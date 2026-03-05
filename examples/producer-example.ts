/**
 * Example NATS Publisher
 * This demonstrates how to send CloudEvents to the comms service.
 */

import { connect, JetStreamClient, NatsConnection, StringCodec } from 'nats';
import { EmailNotification, SmsNotification } from '../src/types';
import { natsConfig, subjects } from '../src/config/nats.config';

const codec = StringCodec();

interface CloudEvent<T> {
  specversion: '1.0';
  id: string;
  source: string;
  type: string;
  time: string;
  datacontenttype: 'application/json';
  data: T;
}

function toCloudEvent<T>(type: string, data: T): CloudEvent<T> {
  return {
    specversion: '1.0',
    id: `evt-${Date.now()}-${Math.random().toString(16).slice(2)}`,
    source: 'vihi-comms-service.examples.producer',
    type,
    time: new Date().toISOString(),
    datacontenttype: 'application/json',
    data,
  };
}

/**
 * Send Email OTP
 */
async function sendEmailOtp(js: JetStreamClient, email: string, otp: string) {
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

  const event = toCloudEvent('vihi.notification.email.commands.v1', message);
  await js.publish(subjects.email, codec.encode(JSON.stringify(event)));

  console.log(`✓ Email OTP sent to ${email}`);
}

/**
 * Send SMS OTP
 */
async function sendSmsOtp(js: JetStreamClient, phone: string, otp: string) {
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

  const event = toCloudEvent('vihi.notification.sms.commands.v1', message);
  await js.publish(subjects.sms, codec.encode(JSON.stringify(event)));

  console.log(`✓ SMS OTP sent to ${phone}`);
}

/**
 * Send Welcome Email
 */
async function sendWelcomeEmail(
  js: JetStreamClient,
  email: string,
  userName: string
) {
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

  const event = toCloudEvent('vihi.notification.email.commands.v1', message);
  await js.publish(subjects.email, codec.encode(JSON.stringify(event)));

  console.log(`✓ Welcome email sent to ${email}`);
}

/**
 * Send Password Reset Email
 */
async function sendPasswordResetEmail(
  js: JetStreamClient,
  email: string,
  userName: string
) {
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

  const event = toCloudEvent('vihi.notification.email.commands.v1', message);
  await js.publish(subjects.email, codec.encode(JSON.stringify(event)));

  console.log(`✓ Password reset email sent to ${email}`);
}

/**
 * Main function - demonstrates all notification types
 */
async function main() {
  let nc: NatsConnection | null = null;
  try {
    console.log('Connecting to NATS...');
    console.log(`Servers: ${natsConfig.servers.join(', ')}`);
    nc = await connect({
      servers: natsConfig.servers,
      name: 'example-producer',
      timeout: natsConfig.timeout,
      maxReconnectAttempts: natsConfig.maxReconnectAttempts,
      reconnectTimeWait: natsConfig.reconnectTimeWait,
    });
    const js = nc.jetstream();
    console.log('✓ Connected to NATS\n');

    // Example 1: Send Email OTP
    console.log(`1. Sending Email OTP to subject: ${subjects.email}...`);
    await sendEmailOtp(js, 'user@example.com', '123456');

    // Wait a bit between messages
    await new Promise(resolve => setTimeout(resolve, 1000));

    // Example 2: Send SMS OTP
    console.log(`\n2. Sending SMS OTP to subject: ${subjects.sms}...`);
    await sendSmsOtp(js, '+916302982475', '654321');

    await new Promise(resolve => setTimeout(resolve, 1000));

    // Example 3: Send Welcome Email
    console.log(`\n3. Sending Welcome Email to subject: ${subjects.email}...`);
    await sendWelcomeEmail(js, 'newuser@example.com', 'Jane Doe');

    await new Promise(resolve => setTimeout(resolve, 1000));

    // Example 4: Send Password Reset Email
    console.log(`\n4. Sending Password Reset Email to subject: ${subjects.email}...`);
    await sendPasswordResetEmail(js, 'user@example.com', 'John Smith');

    console.log('\n✓ All messages sent successfully!');
    console.log('\nCheck the consumer service logs to see the messages being processed.');

  } catch (error) {
    console.error('Error:', error);
  } finally {
    if (nc) {
      await nc.drain();
    }
    console.log('\n✓ Disconnected from NATS');
  }
}

// Run the example
main();
