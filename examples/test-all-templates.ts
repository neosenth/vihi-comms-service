/**
 * Test script for sending all email templates via Kafka
 *
 * Usage:
 *   npx ts-node examples/test-all-templates.ts [email]
 *
 * Examples:
 *   npx ts-node examples/test-all-templates.ts
 *   npx ts-node examples/test-all-templates.ts user@example.com
 *
 * Environment variables:
 *   See .env file for Kafka and topic configuration
 *   TEST_EMAIL - Default recipient email
 */

import { Kafka } from 'kafkajs';
import { kafkaConfig, topics } from '../src/config/kafka.config';

const kafka = new Kafka({
  ...kafkaConfig,
  clientId: 'test-templates-producer',
});

const producer = kafka.producer();

// Generate random 6-digit OTP
function generateOtp(): string {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

async function sendAllTemplates() {
  const args = process.argv.slice(2);
  const recipientEmail = args[0] || process.env.TEST_EMAIL || 'test@example.com';

  console.log('╔═══════════════════════════════════════════╗');
  console.log('║   ALL TEMPLATES TEST - VIHI COMMS         ║');
  console.log('╚═══════════════════════════════════════════╝\n');

  try {
    await producer.connect();
    console.log('✓ Producer connected to Kafka');
    console.log(`  Brokers: ${kafkaConfig.brokers.join(', ')}\n`);

    // 1. OTP Template
    const otpMessage = {
      type: 'email',
      messageId: `email-otp-${Date.now()}`,
      timestamp: new Date().toISOString(),
      recipient: recipientEmail,
      subject: 'Your Verification Code - NEOSENTH',
      templateName: 'NEOSENTH_OTP',
      fromName: 'Neosenth Auth',
      fromEmail: 'no-reply@neosenth.com',
      data: {
        otp: generateOtp(),
        userName: 'Test User',
        companyName: 'NEOSENTH',
        expiryMinutes: 10,
      },
    };

    console.log(`📧 [1/3] Sending OTP Email to topic: ${topics.email}...`);
    console.log(`   Template: NEOSENTH_OTP | OTP: ${otpMessage.data.otp}`);
    await producer.send({
      topic: topics.email,
      messages: [{ key: otpMessage.messageId, value: JSON.stringify(otpMessage) }],
    });
    console.log('   ✓ Sent!\n');

    // Small delay between messages
    await new Promise((resolve) => setTimeout(resolve, 500));

    // 2. Welcome Template
    const welcomeMessage = {
      type: 'email',
      messageId: `email-welcome-${Date.now()}`,
      timestamp: new Date().toISOString(),
      recipient: recipientEmail,
      subject: 'Welcome to NEOSENTH! 🎉',
      templateName: 'NEOSENTH_WELCOME',
      fromName: 'Neosenth Team',
      fromEmail: 'no-reply@neosenth.com',
      data: {
        userName: 'Test User',
        companyName: 'NEOSENTH',
        verificationLink: 'https://neosenth.com/verify?token=test123',
      },
    };

    console.log(`📧 [2/3] Sending Welcome Email to topic: ${topics.email}...`);
    console.log(`   Template: NEOSENTH_WELCOME`);
    await producer.send({
      topic: topics.email,
      messages: [{ key: welcomeMessage.messageId, value: JSON.stringify(welcomeMessage) }],
    });
    console.log('   ✓ Sent!\n');

    // Small delay between messages
    await new Promise((resolve) => setTimeout(resolve, 500));

    // 3. Password Reset Template
    const resetMessage = {
      type: 'email',
      messageId: `email-reset-${Date.now()}`,
      timestamp: new Date().toISOString(),
      recipient: recipientEmail,
      subject: 'Password Reset Request - NEOSENTH',
      templateName: 'NEOSENTH_PASSWORD_RESET',
      fromName: 'Neosenth Security',
      fromEmail: 'no-reply@neosenth.com',
      data: {
        userName: 'Test User',
        companyName: 'NEOSENTH',
        resetLink: 'https://neosenth.com/reset?token=reset123',
        otp: generateOtp(),
        expiryMinutes: 30,
      },
    };

    console.log(`📧 [3/3] Sending Password Reset Email to topic: ${topics.email}...`);
    console.log(`   Template: NEOSENTH_PASSWORD_RESET | OTP: ${resetMessage.data.otp}`);
    await producer.send({
      topic: topics.email,
      messages: [{ key: resetMessage.messageId, value: JSON.stringify(resetMessage) }],
    });
    console.log('   ✓ Sent!\n');

    console.log('═══════════════════════════════════════════');
    console.log('✅ All 3 email templates sent successfully!');
    console.log('═══════════════════════════════════════════');
    console.log(`\nRecipient: ${recipientEmail}`);
    console.log('Check your comms service logs for processing status.\n');

    await producer.disconnect();
  } catch (error) {
    console.error('\n❌ Error sending test emails:', error);
    process.exit(1);
  }
}

sendAllTemplates();
