/**
 * Test script for sending both Email and SMS notifications via Kafka
 *
 * Usage:
 *   npx ts-node examples/test-producer.ts
 *
 * Environment variables:
 *   See .env file for Kafka and topic configuration
 *   TEST_EMAIL - Default recipient email
 *   TEST_PHONE - Default recipient phone number
 */

import { Kafka } from 'kafkajs';
import { kafkaConfig, topics } from '../src/config/kafka.config';

const kafka = new Kafka({
  ...kafkaConfig,
  clientId: 'test-producer',
});

const producer = kafka.producer();

// Generate random 6-digit OTP
function generateOtp(): string {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

async function sendTestMessages() {
  console.log('╔═══════════════════════════════════════════╗');
  console.log('║    EMAIL & SMS TEST - VIHI COMMS          ║');
  console.log('╚═══════════════════════════════════════════╝\n');

  try {
    await producer.connect();
    console.log('✓ Producer connected to Kafka');
    console.log(`  Brokers: ${kafkaConfig.brokers.join(', ')}\n`);

    const emailOtp = generateOtp();
    const smsOtp = generateOtp();

    // Test Email Message
    const emailMessage = {
      type: 'email',
      messageId: `test-email-${Date.now()}`,
      timestamp: new Date().toISOString(),
      recipient: process.env.TEST_EMAIL || 'test@example.com',
      subject: 'Test Email from Kafka',
      templateName: 'NEOSENTH_OTP',
      fromName: 'Neosenth Auth',
      fromEmail: 'no-reply@neosenth.com',
      data: {
        otp: emailOtp,
        userName: 'Test User',
        companyName: 'NEOSENTH',
        expiryMinutes: 10,
      },
    };

    console.log(`📧 Sending email notification to topic: ${topics.email}...`);
    console.log(`   Recipient: ${emailMessage.recipient}`);
    console.log(`   OTP: ${emailOtp}`);
    await producer.send({
      topic: topics.email,
      messages: [
        {
          key: emailMessage.messageId,
          value: JSON.stringify(emailMessage),
        },
      ],
    });
    console.log('   ✓ Email notification sent\n');

    // Test SMS Message
    const smsMessage = {
      type: 'sms',
      messageId: `test-sms-${Date.now()}`,
      timestamp: new Date().toISOString(),
      recipient: process.env.TEST_PHONE || '+916302982475',
      templateName: 'NEOSENTH_OTP',
      data: {
        otp: smsOtp,
        expiryMinutes: 5,
      },
    };

    console.log(`📱 Sending SMS notification to topic: ${topics.sms}...`);
    console.log(`   Recipient: ${smsMessage.recipient}`);
    console.log(`   OTP: ${smsOtp}`);
    await producer.send({
      topic: topics.sms,
      messages: [
        {
          key: smsMessage.messageId,
          value: JSON.stringify(smsMessage),
        },
      ],
    });
    console.log('   ✓ SMS notification sent\n');

    console.log('═══════════════════════════════════════════');
    console.log('✅ All test messages sent successfully!');
    console.log('═══════════════════════════════════════════');
    console.log('\nCheck your consumer logs to see the messages being processed.');

    await producer.disconnect();
  } catch (error) {
    console.error('❌ Error sending test messages:', error);
    process.exit(1);
  }
}

sendTestMessages();
