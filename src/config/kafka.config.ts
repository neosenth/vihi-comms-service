import 'dotenv/config';
import { KafkaConfig, ConsumerConfig, Topics } from '../types';

export const kafkaConfig: KafkaConfig = {
  clientId: process.env.KAFKA_CLIENT_ID || 'vihi-comms-service',
  brokers: (process.env.KAFKA_BROKERS || 'localhost:9092').split(','),
  connectionTimeout: parseInt(process.env.KAFKA_CONNECTION_TIMEOUT || '3000'),
  requestTimeout: parseInt(process.env.KAFKA_REQUEST_TIMEOUT || '30000'),
};

export const consumerConfig: ConsumerConfig = {
  groupId: process.env.KAFKA_GROUP_ID || 'comms-service-group',
  sessionTimeout: parseInt(process.env.KAFKA_SESSION_TIMEOUT || '30000'),
  heartbeatInterval: parseInt(process.env.KAFKA_HEARTBEAT_INTERVAL || '3000'),
};

export const topics: Topics = {
  email: process.env.KAFKA_EMAIL_TOPIC || 'email-notifications',
  otp: process.env.KAFKA_OTP_TOPIC || 'otp-notifications',
  notifications: process.env.KAFKA_NOTIFICATIONS_TOPIC || 'notifications',
};
