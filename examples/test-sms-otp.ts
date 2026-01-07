/**
 * Test script for sending SMS OTP via Kafka
 *
 * Usage:
 *   npx ts-node examples/test-sms-otp.ts [phone] [otp]
 *
 * Examples:
 *   npx ts-node examples/test-sms-otp.ts
 *   npx ts-node examples/test-sms-otp.ts +916302982475
 *   npx ts-node examples/test-sms-otp.ts +916302982475 123456
 *
 * Environment variables:
 *   See .env file for Kafka and topic configuration
 *   TEST_PHONE - Default recipient phone number
 */

import { Kafka } from 'kafkajs';
import { kafkaConfig, topics } from '../src/config/kafka.config';

const kafka = new Kafka({
  ...kafkaConfig,
  clientId: 'test-sms-producer',
});

const producer = kafka.producer();

// Generate random 6-digit OTP
function generateOtp(): string {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

async function sendSmsOtp() {
  const args = process.argv.slice(2);
  const recipientPhone = args[0] || process.env.TEST_PHONE || '+916302982475';
  const otp = args[1] || generateOtp();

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
