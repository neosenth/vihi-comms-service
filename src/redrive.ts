import { connect, consumerOpts, createInbox, JetStreamClient, NatsConnection, StringCodec } from 'nats';
import { consumerConfig, natsConfig, subjects } from './config/nats.config';
import { DlqEnvelope } from './types';

interface RedriveArgs {
  kind: 'email' | 'sms' | 'all';
  since: string;
  limit: number;
  dryRun: boolean;
}

function parseArgs(argv: string[]): RedriveArgs {
  const args: RedriveArgs = {
    kind: 'all',
    since: '24h',
    limit: 100,
    dryRun: false,
  };
  for (const raw of argv) {
    if (raw === '--dry-run') {
      args.dryRun = true;
      continue;
    }
    if (raw.startsWith('--kind=')) {
      const kind = raw.split('=', 2)[1] as RedriveArgs['kind'];
      args.kind = kind;
      continue;
    }
    if (raw.startsWith('--since=')) {
      args.since = raw.split('=', 2)[1];
      continue;
    }
    if (raw.startsWith('--limit=')) {
      args.limit = parseInt(raw.split('=', 2)[1], 10);
    }
  }
  return args;
}

function parseDuration(raw: string): number {
  const units: Record<string, number> = {
    s: 1000,
    m: 60 * 1000,
    h: 60 * 60 * 1000,
    d: 24 * 60 * 60 * 1000,
  };
  const unit = raw.slice(-1);
  const amount = parseInt(raw.slice(0, -1), 10);
  if (!Number.isFinite(amount) || !(unit in units)) {
    throw new Error(`unsupported duration: ${raw}`);
  }
  return amount * units[unit];
}

async function redriveSubject(
  js: JetStreamClient,
  codec: ReturnType<typeof StringCodec>,
  subject: string,
  args: RedriveArgs
): Promise<number> {
  let count = 0;
  const opts = consumerOpts();
  opts.manualAck();
  opts.ackExplicit();
  opts.deliverTo(createInbox());
  opts.startTime(new Date(Date.now() - parseDuration(args.since)));
  const sub = await js.subscribe(subject, opts);
  let idleTimer: NodeJS.Timeout | null = null;

  const resetIdleTimer = () => {
    if (idleTimer) {
      clearTimeout(idleTimer);
    }
    idleTimer = setTimeout(() => {
      sub.unsubscribe();
    }, 1500);
  };

  resetIdleTimer();
  try {
    try {
      for await (const message of sub) {
        resetIdleTimer();
        const payload = codec.decode(message.data);
        const envelope = JSON.parse(payload) as DlqEnvelope;
        if (!envelope.data?.originalPayload || !envelope.data?.originalSubject) {
          message.ack();
          continue;
        }
        if (args.dryRun) {
          console.log(`[DLQ Redrive] dry-run would republish ${envelope.data.kind} command from ${subject}`);
        } else {
          await js.publish(envelope.data.originalSubject, codec.encode(envelope.data.originalPayload));
          console.log(`[DLQ Redrive] republished ${envelope.data.kind} command from ${subject}`);
        }
        message.ack();
        count += 1;
        if (count >= args.limit) {
          sub.unsubscribe();
          break;
        }
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      if (!errorMessage.includes('SUB_CLOSED')) {
        throw error;
      }
    }
  } finally {
    if (idleTimer) {
      clearTimeout(idleTimer);
    }
    try {
      await sub.drain();
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      if (!errorMessage.includes('SUB_CLOSED')) {
        throw error;
      }
    }
  }

  return count;
}

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2));
  const codec = StringCodec();
  const nc: NatsConnection = await connect({
    servers: natsConfig.servers,
    ...(natsConfig.authToken ? { token: natsConfig.authToken } : {}),
    name: `${natsConfig.name}-redrive`,
    timeout: natsConfig.timeout,
    maxReconnectAttempts: natsConfig.maxReconnectAttempts,
    reconnectTimeWait: natsConfig.reconnectTimeWait,
  });
  const js = nc.jetstream();
  try {
    const redrivableSubjects =
      args.kind === 'all'
        ? [subjects.emailDlq, subjects.smsDlq]
        : args.kind === 'email'
          ? [subjects.emailDlq]
          : [subjects.smsDlq];

    let total = 0;
    for (const subject of redrivableSubjects) {
      total += await redriveSubject(js, codec, subject, args);
    }
    console.log(`[DLQ Redrive] completed total=${total} dryRun=${args.dryRun} maxDeliver=${consumerConfig.maxDeliverAttempts}`);
  } finally {
    await nc.drain();
    await nc.close();
  }
}

main().catch((error) => {
  const errorMessage = error instanceof Error ? error.message : String(error);
  console.error('[DLQ Redrive] failed:', errorMessage);
  process.exit(1);
});
