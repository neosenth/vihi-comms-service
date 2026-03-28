import 'dotenv/config';
import { NatsConfig, ConsumerConfig, Subjects } from '../types';

const natsServers = (process.env.NATS_SERVERS || 'nats://localhost:4222')
  .split(',')
  .map((server) => server.trim())
  .filter(Boolean);

export const natsConfig: NatsConfig = {
  servers: natsServers,
  authToken: process.env.NATS_AUTH_TOKEN || '',
  name: process.env.NATS_CLIENT_NAME || process.env.NATS_CLIENT_ID || 'vihi-comms-service',
  timeout: parseInt(process.env.NATS_TIMEOUT || process.env.NATS_CONNECTION_TIMEOUT || '5000', 10),
  maxReconnectAttempts: parseInt(process.env.NATS_MAX_RECONNECT_ATTEMPTS || '-1', 10),
  reconnectTimeWait: parseInt(process.env.NATS_RECONNECT_WAIT || process.env.NATS_HEARTBEAT_INTERVAL || '2000', 10),
};

export const consumerConfig: ConsumerConfig = {
  durableName: process.env.NATS_DURABLE || 'comms-service-durable',
  maxDeliverAttempts: parseInt(process.env.NATS_MAX_DELIVER_ATTEMPTS || '5', 10),
};

export const subjects: Subjects = {
  email: process.env.NATS_SUBJECT_EMAIL || 'vihi.notification.email.commands.v1',
  sms: process.env.NATS_SUBJECT_SMS || 'vihi.notification.sms.commands.v1',
  emailDlq: process.env.NATS_SUBJECT_EMAIL_DLQ || 'vihi.notification.email.commands.dlq.v1',
  smsDlq: process.env.NATS_SUBJECT_SMS_DLQ || 'vihi.notification.sms.commands.dlq.v1',
};
