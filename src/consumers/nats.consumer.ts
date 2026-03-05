import {
  Codec,
  connect,
  consumerOpts,
  createInbox,
  JetStreamClient,
  JetStreamSubscription,
  JsMsg,
  NatsConnection,
  StringCodec,
} from 'nats';
import { consumerConfig, natsConfig, subjects } from '../config/nats.config';
import { handleEmailMessage } from '../handlers/email.handler';
import { handleSmsMessage } from '../handlers/sms.handler';

interface SubjectSubscription {
  kind: 'email' | 'sms';
  subject: string;
  durable: string;
  subscription: JetStreamSubscription;
}

export class NatsConsumerService {
  private nc: NatsConnection | null;
  private js: JetStreamClient | null;
  private readonly codec: Codec<string>;
  private readonly subscriptions: SubjectSubscription[];
  private isConnected: boolean;

  constructor() {
    this.nc = null;
    this.js = null;
    this.codec = StringCodec();
    this.subscriptions = [];
    this.isConnected = false;
  }

  async connect(): Promise<void> {
    try {
      this.nc = await connect({
        servers: natsConfig.servers,
        token: natsConfig.authToken,
        name: natsConfig.name,
        timeout: natsConfig.timeout,
        maxReconnectAttempts: natsConfig.maxReconnectAttempts,
        reconnectTimeWait: natsConfig.reconnectTimeWait,
      });
      this.js = this.nc.jetstream();
      this.isConnected = true;
      console.log('[NATS Consumer] Connected successfully');
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      console.error('[NATS Consumer] Connection failed:', errorMessage);
      throw error;
    }
  }

  async subscribe(): Promise<void> {
    try {
      if (!this.js) {
        throw new Error('JetStream client is not initialized');
      }

      const subjectEntries: Array<{ kind: 'email' | 'sms'; subject: string; durable: string }> = [
        {
          kind: 'email',
          subject: subjects.email,
          durable: `${consumerConfig.durableName}-email`,
        },
        {
          kind: 'sms',
          subject: subjects.sms,
          durable: `${consumerConfig.durableName}-sms`,
        },
      ];

      console.log(
        '[NATS Consumer] Subscribing to subjects:',
        subjectEntries.map((entry) => entry.subject)
      );

      for (const entry of subjectEntries) {
        const opts = consumerOpts();
        opts.durable(entry.durable);
        opts.manualAck();
        opts.ackExplicit();
        opts.deliverNew();
        opts.deliverTo(createInbox());

        const subscription = await this.js.subscribe(entry.subject, opts);
        this.subscriptions.push({ ...entry, subscription });
        console.log(
          `[NATS Consumer] ✓ Subscribed to subject: ${entry.subject} with durable: ${entry.durable}`
        );
      }

      console.log('[NATS Consumer] Successfully subscribed to all subjects');
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      console.error('[NATS Consumer] ❌ Subscription failed:', errorMessage);
      console.error('[NATS Consumer] Make sure NATS/JetStream is running');
      console.error('[NATS Consumer] Expected subjects:', [subjects.email, subjects.sms]);
      throw error;
    }
  }

  async startConsuming(): Promise<void> {
    try {
      if (this.subscriptions.length === 0) {
        throw new Error('No subscriptions available. Call subscribe() before startConsuming().');
      }

      for (const subscription of this.subscriptions) {
        void this.processSubscription(subscription);
      }

      console.log('[NATS Consumer] Started consuming messages');
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      console.error('[NATS Consumer] Error starting consumer:', errorMessage);
      throw error;
    }
  }

  private async processSubscription(subscription: SubjectSubscription): Promise<void> {
    for await (const message of subscription.subscription) {
      await this.processMessage(subscription.kind, subscription.subject, message);
    }
  }

  private async processMessage(
    kind: 'email' | 'sms',
    subject: string,
    message: JsMsg
  ): Promise<void> {
    const messageValue = this.codec.decode(message.data);

    try {
      console.log(`\n[NATS Consumer] 📨 Received message from subject: ${subject}`, {
        sequence: message.seq,
      });

      if (!messageValue) {
        console.warn('[NATS Consumer] ⚠️  Message has no value, acking and skipping');
        message.ack();
        return;
      }

      if (kind === 'email') {
        console.log('[NATS Consumer] → Routing to Email Handler');
        const result = await handleEmailMessage(messageValue);
        if (!result.success) {
          console.error('[NATS Consumer] Email handler returned failure', {
            error: result.error,
            details: result.details,
          });
        }
      } else {
        console.log('[NATS Consumer] → Routing to SMS Handler');
        const result = await handleSmsMessage(messageValue);
        if (!result.success) {
          console.error('[NATS Consumer] SMS handler returned failure', {
            error: result.error,
            details: result.details,
          });
        }
      }

      // Ack even when handler returns a validation/business error to avoid poison-message loops.
      message.ack();
      console.log('[NATS Consumer] ✓ Message processed and acked\n');
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      console.error('[NATS Consumer] ❌ Error processing message:', {
        subject,
        sequence: message.seq,
        error: errorMessage,
        messagePreview: messageValue.substring(0, 100),
      });

      // NAK unexpected runtime failures so message can be retried.
      message.nak();
    }
  }

  async disconnect(): Promise<void> {
    try {
      await Promise.all(
        this.subscriptions.map(async ({ subscription }) => {
          try {
            await subscription.drain();
          } catch (error) {
            const errorMessage = error instanceof Error ? error.message : 'Unknown error';
            console.error('[NATS Consumer] Error draining subscription:', errorMessage);
          }
        })
      );

      this.subscriptions.length = 0;

      if (this.nc) {
        await this.nc.drain();
        await this.nc.close();
      }

      this.isConnected = false;
      this.js = null;
      this.nc = null;
      console.log('[NATS Consumer] Disconnected');
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      console.error('[NATS Consumer] Error disconnecting:', errorMessage);
    }
  }

  async shutdown(): Promise<void> {
    console.log('[NATS Consumer] Shutting down gracefully...');
    await this.disconnect();
  }
}
