/**
 * Test script for sending both Email and SMS notifications via NATS
 *
 * Usage:
 *   npx ts-node examples/test-producer.ts
 *
 * Environment variables:
 *   See .env file for NATS and subject configuration
 *   TEST_EMAIL - Default recipient email
 *   TEST_PHONE - Default recipient phone number
 */

import { connect, StringCodec } from 'nats';
import { natsConfig, subjects } from '../src/config/nats.config';

const codec = StringCodec();

// Generate random 6-digit OTP
function generateOtp(): string {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

async function sendTestMessages() {
  console.log('╔═══════════════════════════════════════════╗');
  console.log('║    EMAIL & SMS TEST - VIHI COMMS          ║');
  console.log('╚═══════════════════════════════════════════╝\n');

  try {
    const nc = await connect({
      servers: natsConfig.servers,
      name: 'test-producer',
      timeout: natsConfig.timeout,
      maxReconnectAttempts: natsConfig.maxReconnectAttempts,
      reconnectTimeWait: natsConfig.reconnectTimeWait,
    });
    const js = nc.jetstream();
    console.log('✓ Publisher connected to NATS');
    console.log(`  Servers: ${natsConfig.servers.join(', ')}\n`);

    const emailOtp = generateOtp();
    const smsOtp = generateOtp();

    // Test Email Message
    const emailMessage = {
      type: 'email',
      messageId: `test-email-${Date.now()}`,
      timestamp: new Date().toISOString(),
      recipient: process.env.TEST_EMAIL || 'test@example.com',
      subject: 'Test Email from NATS',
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

    const emailEvent = {
      specversion: '1.0',
      id: `evt-email-${Date.now()}`,
      source: 'vihi-comms-service.examples.test-producer',
      type: 'vihi.notification.email.commands.v1',
      time: new Date().toISOString(),
      datacontenttype: 'application/json',
      data: emailMessage,
    };

    console.log(`📧 Sending email notification to subject: ${subjects.email}...`);
    console.log(`   Recipient: ${emailMessage.recipient}`);
    console.log(`   OTP: ${emailOtp}`);
    await js.publish(subjects.email, codec.encode(JSON.stringify(emailEvent)));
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
        androidSmsRetrieverAppHash: process.env.TEST_ANDROID_APP_HASH,
        expiryMinutes: 5,
      },
    };

    const smsEvent = {
      specversion: '1.0',
      id: `evt-sms-${Date.now()}`,
      source: 'vihi-comms-service.examples.test-producer',
      type: 'vihi.notification.sms.commands.v1',
      time: new Date().toISOString(),
      datacontenttype: 'application/json',
      data: smsMessage,
    };

    console.log(`📱 Sending SMS notification to subject: ${subjects.sms}...`);
    console.log(`   Recipient: ${smsMessage.recipient}`);
    console.log(`   OTP: ${smsOtp}`);
    console.log(`   App hash: ${process.env.TEST_ANDROID_APP_HASH || '(service default)'}`);
    await js.publish(subjects.sms, codec.encode(JSON.stringify(smsEvent)));
    console.log('   ✓ SMS notification sent\n');

    console.log('═══════════════════════════════════════════');
    console.log('✅ All test messages sent successfully!');
    console.log('═══════════════════════════════════════════');
    console.log('\nCheck your consumer logs to see the messages being processed.');

    await nc.drain();
  } catch (error) {
    console.error('❌ Error sending test messages:', error);
    process.exit(1);
  }
}

sendTestMessages();
