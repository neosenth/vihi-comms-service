/**
 * Test script for sending Email OTP via NATS
 *
 * Usage:
 *   npx ts-node examples/test-email-otp.ts <email> <otp>
 *
 * Example:
 *   npx ts-node examples/test-email-otp.ts user@example.com 123456
 */

import { connect, StringCodec } from 'nats';
import { natsConfig, subjects } from '../src/config/nats.config';

const codec = StringCodec();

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
    const nc = await connect({
      servers: natsConfig.servers,
      name: 'test-email-producer',
      timeout: natsConfig.timeout,
      maxReconnectAttempts: natsConfig.maxReconnectAttempts,
      reconnectTimeWait: natsConfig.reconnectTimeWait,
    });
    const js = nc.jetstream();
    console.log('✓ Publisher connected to NATS');
    console.log(`  Servers: ${natsConfig.servers.join(', ')}\n`);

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

    const emailEvent = {
      specversion: '1.0',
      id: `evt-email-otp-${Date.now()}`,
      source: 'vihi-comms-service.examples.test-email-otp',
      type: 'vihi.notification.email.commands.v1',
      time: new Date().toISOString(),
      datacontenttype: 'application/json',
      data: emailMessage,
    };

    console.log(`📤 Sending to NATS subject: ${subjects.email}...`);
    await js.publish(subjects.email, codec.encode(JSON.stringify(emailEvent)));

    console.log('\n✅ Email OTP sent successfully!');
    console.log('   Check your comms service logs for processing status.');
    console.log(`   Check inbox: ${recipientEmail}\n`);

    await nc.drain();
  } catch (error) {
    console.error('\n❌ Error sending email OTP:', error);
    process.exit(1);
  }
}

sendEmailOtp();
