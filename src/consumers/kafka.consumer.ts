import { Kafka, Consumer, Admin, EachMessagePayload } from 'kafkajs';
import { kafkaConfig, consumerConfig, topics } from '../config/kafka.config';
import { handleEmailMessage } from '../handlers/email.handler';
import { handleSmsMessage } from '../handlers/sms.handler';

export class KafkaConsumerService {
  private kafka: Kafka;
  private consumer: Consumer;
  private admin: Admin;
  private isConnected: boolean;

  constructor() {
    this.kafka = new Kafka(kafkaConfig);
    this.consumer = this.kafka.consumer(consumerConfig);
    this.admin = this.kafka.admin();
    this.isConnected = false;
  }

  async connect(): Promise<void> {
    try {
      await this.consumer.connect();
      this.isConnected = true;
      console.log('[Kafka Consumer] Connected successfully');
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      console.error('[Kafka Consumer] Connection failed:', errorMessage);
      throw error;
    }
  }

  async ensureTopicsExist(): Promise<void> {
    const topicsToCreate = [topics.email, topics.sms];

    try {
      await this.admin.connect();
      console.log('[Kafka Admin] Connected successfully');

      // Fetch existing topics
      const existingTopics = await this.admin.listTopics();
      console.log('[Kafka Admin] Existing topics:', existingTopics);

      // Filter out topics that already exist
      const missingTopics = topicsToCreate.filter(
        (topic) => !existingTopics.includes(topic)
      );

      if (missingTopics.length === 0) {
        console.log('[Kafka Admin] All required topics already exist');
      } else {
        console.log('[Kafka Admin] Creating missing topics:', missingTopics);

        await this.admin.createTopics({
          topics: missingTopics.map((topic) => ({
            topic,
            numPartitions: 1,
            replicationFactor: 1,
          })),
          waitForLeaders: true,
        });

        console.log('[Kafka Admin] ✓ Topics created successfully:', missingTopics);
      }

      await this.admin.disconnect();
      console.log('[Kafka Admin] Disconnected');
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      console.error('[Kafka Admin] ❌ Failed to ensure topics exist:', errorMessage);

      // Try to disconnect admin even if there was an error
      try {
        await this.admin.disconnect();
      } catch {
        // Ignore disconnect errors
      }

      throw error;
    }
  }

  async subscribe(): Promise<void> {
    try {
      const topicsToSubscribe = [topics.email, topics.sms];

      console.log('[Kafka Consumer] Subscribing to topics:', topicsToSubscribe);

      // Subscribe to email topic
      await this.consumer.subscribe({
        topic: topics.email,
        fromBeginning: false,
      });
      console.log(`[Kafka Consumer] ✓ Subscribed to topic: ${topics.email}`);

      // Subscribe to SMS topic
      await this.consumer.subscribe({
        topic: topics.sms,
        fromBeginning: false,
      });
      console.log(`[Kafka Consumer] ✓ Subscribed to topic: ${topics.sms}`);

      console.log('[Kafka Consumer] Successfully subscribed to all topics');
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      console.error('[Kafka Consumer] ❌ Subscription failed:', errorMessage);
      console.error('[Kafka Consumer] Make sure Kafka is running');
      console.error('[Kafka Consumer] Expected topics:', [topics.email, topics.sms]);
      throw error;
    }
  }

  async startConsuming(): Promise<void> {
    try {
      await this.consumer.run({
        eachMessage: async ({ topic, partition, message }: EachMessagePayload) => {
          const messageValue = message.value?.toString();

          try {
            console.log(`\n[Kafka Consumer] 📨 Received message from topic: ${topic}`, {
              partition,
              offset: message.offset,
              timestamp: message.timestamp,
            });

            if (!messageValue) {
              console.warn('[Kafka Consumer] ⚠️  Message has no value, skipping');
              return;
            }

            // Route message to appropriate handler
            if (topic === topics.email) {
              console.log('[Kafka Consumer] → Routing to Email Handler');
              await handleEmailMessage(message);
            } else if (topic === topics.sms) {
              console.log('[Kafka Consumer] → Routing to SMS Handler');
              await handleSmsMessage(message);
            } else {
              console.warn(`[Kafka Consumer] ⚠️  Unknown topic: ${topic}`);
            }

            console.log('[Kafka Consumer] ✓ Message processed successfully\n');
          } catch (error) {
            const errorMessage = error instanceof Error ? error.message : 'Unknown error';
            console.error('[Kafka Consumer] ❌ Error processing message:', {
              topic,
              partition,
              offset: message.offset,
              error: errorMessage,
              messagePreview: messageValue?.substring(0, 100),
            });
            // Don't throw - let consumer continue processing other messages
          }
        },
      });

      console.log('[Kafka Consumer] Started consuming messages');
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      console.error('[Kafka Consumer] Error starting consumer:', errorMessage);
      throw error;
    }
  }

  async disconnect(): Promise<void> {
    try {
      await this.consumer.disconnect();
      this.isConnected = false;
      console.log('[Kafka Consumer] Disconnected');
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      console.error('[Kafka Consumer] Error disconnecting:', errorMessage);
    }
  }

  async shutdown(): Promise<void> {
    console.log('[Kafka Consumer] Shutting down gracefully...');
    await this.disconnect();
  }
}
