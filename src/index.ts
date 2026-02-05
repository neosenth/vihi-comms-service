import { KafkaConsumerService } from './consumers/kafka.consumer';
import { isMockMode } from './config/mock.config';

// Initialize consumer service
const consumerService = new KafkaConsumerService();

// Graceful shutdown handler
const gracefulShutdown = async (signal: string): Promise<void> => {
  console.log(`\n[Service] Received ${signal}, starting graceful shutdown...`);

  try {
    await consumerService.shutdown();
    console.log('[Service] Graceful shutdown completed');
    process.exit(0);
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    console.error('[Service] Error during shutdown:', errorMessage);
    process.exit(1);
  }
};

// Register shutdown handlers
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

// Handle uncaught errors
process.on('uncaughtException', (error: Error) => {
  console.error('[Service] Uncaught Exception:', error);
  gracefulShutdown('UNCAUGHT_EXCEPTION');
});

process.on('unhandledRejection', (reason: unknown, promise: Promise<unknown>) => {
  console.error('[Service] Unhandled Rejection at:', promise, 'reason:', reason);
  gracefulShutdown('UNHANDLED_REJECTION');
});

// Start the service
async function startService(): Promise<void> {
  try {
    console.log('[Service] Starting VIHI Communication Service...');
    if (isMockMode()) {
      console.log('[Service] MOCK mode enabled - emails and SMS will not be sent');
    }

    // Connect to Kafka
    await consumerService.connect();

    // Subscribe to topics
    await consumerService.subscribe();

    // Start consuming messages
    await consumerService.startConsuming();

    console.log('[Service] Service is running and consuming messages');
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    console.error('[Service] Failed to start service:', errorMessage);
    process.exit(1);
  }
}

// Start the service
startService();
