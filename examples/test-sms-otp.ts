/**
 * Test script for sending SMS OTP via NATS
 *
 * Usage:
 *   npx ts-node examples/test-sms-otp.ts <phone> <otp> [android-app-hash]
 *
 * Example:
 *   npx ts-node examples/test-sms-otp.ts +916302982475 123456 FA+9qCX9VSu
 */

import { connect, StringCodec } from 'nats';
import { natsConfig, subjects } from '../src/config/nats.config';

const codec = StringCodec();

async function sendSmsOtp() {
  const args = process.argv.slice(2);

  if (args.length < 2) {
    console.error('Usage: npx ts-node examples/test-sms-otp.ts <phone> <otp> [android-app-hash]');
    console.error('Example: npx ts-node examples/test-sms-otp.ts +916302982475 123456 FA+9qCX9VSu');
    process.exit(1);
  }

  const [recipientPhone, otp, androidSmsRetrieverAppHash] = args;

  console.log('╔═══════════════════════════════════════════╗');
  console.log('║        SMS OTP TEST - VIHI COMMS          ║');
  console.log('╚═══════════════════════════════════════════╝\n');

  try {
    const nc = await connect({
      servers: natsConfig.servers,
      name: 'test-sms-producer',
      timeout: natsConfig.timeout,
      maxReconnectAttempts: natsConfig.maxReconnectAttempts,
      reconnectTimeWait: natsConfig.reconnectTimeWait,
    });
    const js = nc.jetstream();
    console.log('✓ Publisher connected to NATS');
    console.log(`  Servers: ${natsConfig.servers.join(', ')}\n`);

    const smsMessage = {
      type: 'sms',
      messageId: `sms-otp-${Date.now()}`,
      timestamp: new Date().toISOString(),
      recipient: recipientPhone,
      templateName: 'NEOSENTH_OTP',
      data: {
        otp: otp,
        androidSmsRetrieverAppHash,
        expiryMinutes: 5,
      },
    };

    console.log('📱 SMS OTP Details:');
    console.log('─────────────────────────────────────────────');
    console.log(`  Recipient:  ${recipientPhone}`);
    console.log(`  OTP:        ${otp}`);
    console.log(`  App hash:   ${androidSmsRetrieverAppHash || '(service default)'}`);
    console.log(`  Template:   NEOSENTH_OTP`);
    console.log(`  Expiry:     5 minutes`);
    console.log(`  Message ID: ${smsMessage.messageId}`);
    console.log('─────────────────────────────────────────────\n');

    const smsEvent = {
      specversion: '1.0',
      id: `evt-sms-otp-${Date.now()}`,
      source: 'vihi-comms-service.examples.test-sms-otp',
      type: 'vihi.notification.sms.commands.v1',
      time: new Date().toISOString(),
      datacontenttype: 'application/json',
      data: smsMessage,
    };

    console.log(`📤 Sending to NATS subject: ${subjects.sms}...`);
    await js.publish(subjects.sms, codec.encode(JSON.stringify(smsEvent)));

    console.log('\n✅ SMS OTP sent successfully!');
    console.log('   Check your comms service logs for processing status.');
    console.log(`   Check phone: ${recipientPhone}\n`);

    await nc.drain();
  } catch (error) {
    console.error('\n❌ Error sending SMS OTP:', error);
    process.exit(1);
  }
}

sendSmsOtp();
