/**
 * Example Kafka Producer
 * This demonstrates how to send messages to the comms service
 *
 * Environment variables:
 *   See .env file for Kafka and topic configuration
 */

import { Kafka } from 'kafkajs';
import { EmailNotification, SmsNotification } from '../src/types';
import { kafkaConfig, topics } from '../src/config/kafka.config';

// Initialize Kafka
const kafka = new Kafka({
  ...kafkaConfig,
  clientId: 'example-producer',
});

const producer = kafka.producer();

/**
 * Send Email OTP
 */
async function sendEmailOtp(email: string, otp: string) {
  const message: EmailNotification = {
    type: 'email',
    messageId: `email-${Date.now()}`,
    timestamp: new Date().toISOString(),
    recipient: email,
    subject: 'Your OTP Code - NEOSENTH',
    templateName: 'NEOSENTH_OTP',
    fromName: 'Neosenth Auth',
    fromEmail: 'no-reply@neosenth.com',
    data: {
      otp,
      userName: 'Test User',
      companyName: 'NEOSENTH',
      expiryMinutes: 10,
    },
  };

  await producer.send({
    topic: topics.email,
    messages: [{
      key: email,
      value: JSON.stringify(message),
    }],
  });

  console.log(`✓ Email OTP sent to ${email}`);
}

/**
 * Send SMS OTP
 */
async function sendSmsOtp(phone: string, otp: string) {
  const message: SmsNotification = {
    type: 'sms',
    messageId: `sms-${Date.now()}`,
    timestamp: new Date().toISOString(),
    recipient: phone,
    templateName: 'NEOSENTH_OTP',
    data: {
      otp,
      expiryMinutes: 10,
    },
  };

  await producer.send({
    topic: topics.sms,
    messages: [{
      key: phone,
      value: JSON.stringify(message),
    }],
  });

  console.log(`✓ SMS OTP sent to ${phone}`);
}

/**
 * Send Welcome Email
 */
async function sendWelcomeEmail(email: string, userName: string) {
  const message: EmailNotification = {
    type: 'email',
    messageId: `welcome-${Date.now()}`,
    timestamp: new Date().toISOString(),
    recipient: email,
    subject: 'Welcome to NEOSENTH!',
    templateName: 'NEOSENTH_WELCOME',
    fromName: 'NEOSENTH',
    fromEmail: 'hello@neosenth.com',
    data: {
      userName,
      companyName: 'NEOSENTH',
      verificationLink: `https://app.neosenth.com/verify?token=${Date.now()}`,
    },
  };

  await producer.send({
    topic: topics.email,
    messages: [{
      key: email,
      value: JSON.stringify(message),
    }],
  });

  console.log(`✓ Welcome email sent to ${email}`);
}

/**
 * Send Password Reset Email
 */
async function sendPasswordResetEmail(email: string, userName: string) {
  const message: EmailNotification = {
    type: 'email',
    messageId: `reset-${Date.now()}`,
    timestamp: new Date().toISOString(),
    recipient: email,
    subject: 'Password Reset Request - NEOSENTH',
    templateName: 'NEOSENTH_PASSWORD_RESET',
    fromName: 'NEOSENTH Security',
    fromEmail: 'security@neosenth.com',
    data: {
      userName,
      companyName: 'NEOSENTH',
      resetLink: `https://app.neosenth.com/reset-password?token=${Date.now()}`,
      expiryMinutes: 30,
    },
  };

  await producer.send({
    topic: topics.email,
    messages: [{
      key: email,
      value: JSON.stringify(message),
    }],
  });

  console.log(`✓ Password reset email sent to ${email}`);
}

/**
 * Main function - demonstrates all notification types
 */
async function main() {
  try {
    console.log('Connecting to Kafka...');
    console.log(`Brokers: ${kafkaConfig.brokers.join(', ')}`);
    await producer.connect();
    console.log('✓ Connected to Kafka\n');

    // Example 1: Send Email OTP
    console.log(`1. Sending Email OTP to topic: ${topics.email}...`);
    await sendEmailOtp('user@example.com', '123456');

    // Wait a bit between messages
    await new Promise(resolve => setTimeout(resolve, 1000));

    // Example 2: Send SMS OTP
    console.log(`\n2. Sending SMS OTP to topic: ${topics.sms}...`);
    await sendSmsOtp('+916302982475', '654321');

    await new Promise(resolve => setTimeout(resolve, 1000));

    // Example 3: Send Welcome Email
    console.log(`\n3. Sending Welcome Email to topic: ${topics.email}...`);
    await sendWelcomeEmail('newuser@example.com', 'Jane Doe');

    await new Promise(resolve => setTimeout(resolve, 1000));

    // Example 4: Send Password Reset Email
    console.log(`\n4. Sending Password Reset Email to topic: ${topics.email}...`);
    await sendPasswordResetEmail('user@example.com', 'John Smith');

    console.log('\n✓ All messages sent successfully!');
    console.log('\nCheck the consumer service logs to see the messages being processed.');

  } catch (error) {
    console.error('Error:', error);
  } finally {
    await producer.disconnect();
    console.log('\n✓ Disconnected from Kafka');
  }
}

// Run the example
main();
