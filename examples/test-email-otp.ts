/**
 * Test script for sending Email OTP via Kafka
 *
 * Usage:
 *   npx ts-node examples/test-email-otp.ts [email] [otp]
 *
 * Examples:
 *   npx ts-node examples/test-email-otp.ts
 *   npx ts-node examples/test-email-otp.ts user@example.com
 *   npx ts-node examples/test-email-otp.ts user@example.com 123456
 *
 * Environment variables:
 *   See .env file for Kafka and topic configuration
 *   TEST_EMAIL - Default recipient email
 */

import { Kafka } from 'kafkajs';
import { kafkaConfig, topics } from '../src/config/kafka.config';

const kafka = new Kafka({
  ...kafkaConfig,
  clientId: 'test-email-producer',
});

const producer = kafka.producer();

// Generate random 6-digit OTP
function generateOtp(): string {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

async function sendEmailOtp() {
  const args = process.argv.slice(2);
  const recipientEmail = args[0] || process.env.TEST_EMAIL || 'test@example.com';
  const otp = args[1] || generateOtp();

  console.log('╔═══════════════════════════════════════════╗');
  console.log('║       EMAIL OTP TEST - VIHI COMMS         ║');
  console.log('╚═══════════════════════════════════════════╝\n');

  try {
    await producer.connect();
    console.log('✓ Producer connected to Kafka');
    console.log(`  Brokers: ${kafkaConfig.brokers.join(', ')}\n`);

    const emailMessage = {
      type: 'email',
      messageId: `email-otp-${Date.now()}`,
      timestamp: new Date().toISOString(),
      recipient: recipientEmail,
      subject: 'Your Verification Code - NEOSENTH',
      templateName: 'otp',
      fromName: 'Neosenth Auth',
      fromEmail: 'no-reply@neosenth.com',
      data: {
        otp: otp,
        userName: 'User',
        companyName: 'NEOSENTH',
        expiryMinutes: 10,
      },
    };

    console.log('📧 Email OTP Details:');
    console.log('─────────────────────────────────────────────');
    console.log(`  Recipient:  ${recipientEmail}`);
    console.log(`  OTP:        ${otp}`);
    console.log(`  Template:   otp`);
    console.log(`  Expiry:     10 minutes`);
    console.log(`  Message ID: ${emailMessage.messageId}`);
    console.log('─────────────────────────────────────────────\n');

    console.log(`📤 Sending to Kafka topic: ${topics.email}...`);
    await producer.send({
      topic: topics.email,
      messages: [
        {
          key: emailMessage.messageId,
          value: JSON.stringify(emailMessage),
        },
      ],
    });

    console.log('\n✅ Email OTP sent successfully!');
    console.log('   Check your comms service logs for processing status.');
    console.log(`   Check inbox: ${recipientEmail}\n`);

    await producer.disconnect();
  } catch (error) {
    console.error('\n❌ Error sending email OTP:', error);
    process.exit(1);
  }
}

sendEmailOtp();
