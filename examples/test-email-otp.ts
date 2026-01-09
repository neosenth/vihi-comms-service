/**
 * Test script for sending Email OTP via Kafka
 *
 * Usage:
 *   npx ts-node examples/test-email-otp.ts <email> <otp>
 *
 * Example:
 *   npx ts-node examples/test-email-otp.ts user@example.com 123456
 */

import { Kafka } from 'kafkajs';
import { kafkaConfig, topics } from '../src/config/kafka.config';

const kafka = new Kafka({
  ...kafkaConfig,
  clientId: 'test-email-producer',
});

const producer = kafka.producer();

async function sendEmailOtp() {
  const args = process.argv.slice(2);

  if (args.length < 2) {
    console.error('Usage: npx ts-node examples/test-email-otp.ts <email> <otp>');
    console.error('Example: npx ts-node examples/test-email-otp.ts user@example.com 123456');
    process.exit(1);
  }

  const [recipientEmail, otp] = args;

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
      templateName: 'NEOSENTH_OTP',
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
    console.log(`  Template:   NEOSENTH_OTP`);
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
