/**
 * Test script for sending SMS OTP via Kafka
 *
 * Usage:
 *   npx ts-node examples/test-sms-otp.ts <phone> <otp>
 *
 * Example:
 *   npx ts-node examples/test-sms-otp.ts +916302982475 123456
 */

import { Kafka } from 'kafkajs';
import { kafkaConfig, topics } from '../src/config/kafka.config';

const kafka = new Kafka({
  ...kafkaConfig,
  clientId: 'test-sms-producer',
});

const producer = kafka.producer();

async function sendSmsOtp() {
  const args = process.argv.slice(2);

  if (args.length < 2) {
    console.error('Usage: npx ts-node examples/test-sms-otp.ts <phone> <otp>');
    console.error('Example: npx ts-node examples/test-sms-otp.ts +916302982475 123456');
    process.exit(1);
  }

  const [recipientPhone, otp] = args;

  console.log('╔═══════════════════════════════════════════╗');
  console.log('║        SMS OTP TEST - VIHI COMMS          ║');
  console.log('╚═══════════════════════════════════════════╝\n');

  try {
    await producer.connect();
    console.log('✓ Producer connected to Kafka');
    console.log(`  Brokers: ${kafkaConfig.brokers.join(', ')}\n`);

    const smsMessage = {
      type: 'sms',
      messageId: `sms-otp-${Date.now()}`,
      timestamp: new Date().toISOString(),
      recipient: recipientPhone,
      templateName: 'NEOSENTH_OTP',
      data: {
        otp: otp,
        expiryMinutes: 5,
      },
    };

    console.log('📱 SMS OTP Details:');
    console.log('─────────────────────────────────────────────');
    console.log(`  Recipient:  ${recipientPhone}`);
    console.log(`  OTP:        ${otp}`);
    console.log(`  Template:   NEOSENTH_OTP`);
    console.log(`  Expiry:     5 minutes`);
    console.log(`  Message ID: ${smsMessage.messageId}`);
    console.log('─────────────────────────────────────────────\n');

    console.log(`📤 Sending to Kafka topic: ${topics.sms}...`);
    await producer.send({
      topic: topics.sms,
      messages: [
        {
          key: smsMessage.messageId,
          value: JSON.stringify(smsMessage),
        },
      ],
    });

    console.log('\n✅ SMS OTP sent successfully!');
    console.log('   Check your comms service logs for processing status.');
    console.log(`   Check phone: ${recipientPhone}\n`);

    await producer.disconnect();
  } catch (error) {
    console.error('\n❌ Error sending SMS OTP:', error);
    process.exit(1);
  }
}

sendSmsOtp();
