/**
 * Test script for sending all email templates via NATS
 *
 * Usage:
 *   npx ts-node examples/test-all-templates.ts [email]
 *
 * Examples:
 *   npx ts-node examples/test-all-templates.ts
 *   npx ts-node examples/test-all-templates.ts user@example.com
 *
 * Environment variables:
 *   See .env file for NATS and subject configuration
 *   TEST_EMAIL - Default recipient email
 */

import { connect, StringCodec } from 'nats';
import { natsConfig, subjects } from '../src/config/nats.config';

const codec = StringCodec();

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
    const nc = await connect({
      servers: natsConfig.servers,
      name: 'test-templates-producer',
      timeout: natsConfig.timeout,
      maxReconnectAttempts: natsConfig.maxReconnectAttempts,
      reconnectTimeWait: natsConfig.reconnectTimeWait,
    });
    const js = nc.jetstream();
    console.log('✓ Publisher connected to NATS');
    console.log(`  Servers: ${natsConfig.servers.join(', ')}\n`);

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

    const otpEvent = {
      specversion: '1.0',
      id: `evt-template-otp-${Date.now()}`,
      source: 'vihi-comms-service.examples.test-all-templates',
      type: 'vihi.notification.email.commands.v1',
      time: new Date().toISOString(),
      datacontenttype: 'application/json',
      data: otpMessage,
    };

    console.log(`📧 [1/3] Sending OTP Email to subject: ${subjects.email}...`);
    console.log(`   Template: NEOSENTH_OTP | OTP: ${otpMessage.data.otp}`);
    await js.publish(subjects.email, codec.encode(JSON.stringify(otpEvent)));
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

    const welcomeEvent = {
      specversion: '1.0',
      id: `evt-template-welcome-${Date.now()}`,
      source: 'vihi-comms-service.examples.test-all-templates',
      type: 'vihi.notification.email.commands.v1',
      time: new Date().toISOString(),
      datacontenttype: 'application/json',
      data: welcomeMessage,
    };

    console.log(`📧 [2/3] Sending Welcome Email to subject: ${subjects.email}...`);
    console.log(`   Template: NEOSENTH_WELCOME`);
    await js.publish(subjects.email, codec.encode(JSON.stringify(welcomeEvent)));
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

    const resetEvent = {
      specversion: '1.0',
      id: `evt-template-reset-${Date.now()}`,
      source: 'vihi-comms-service.examples.test-all-templates',
      type: 'vihi.notification.email.commands.v1',
      time: new Date().toISOString(),
      datacontenttype: 'application/json',
      data: resetMessage,
    };

    console.log(`📧 [3/3] Sending Password Reset Email to subject: ${subjects.email}...`);
    console.log(`   Template: NEOSENTH_PASSWORD_RESET | OTP: ${resetMessage.data.otp}`);
    await js.publish(subjects.email, codec.encode(JSON.stringify(resetEvent)));
    console.log('   ✓ Sent!\n');

    console.log('═══════════════════════════════════════════');
    console.log('✅ All 3 email templates sent successfully!');
    console.log('═══════════════════════════════════════════');
    console.log(`\nRecipient: ${recipientEmail}`);
    console.log('Check your comms service logs for processing status.\n');

    await nc.drain();
  } catch (error) {
    console.error('\n❌ Error sending test emails:', error);
    process.exit(1);
  }
}

sendAllTemplates();
