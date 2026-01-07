import { Kafka } from 'kafkajs';
import 'dotenv/config';

const kafka = new Kafka({
  clientId: 'test-producer',
  brokers: (process.env.KAFKA_BROKERS || 'localhost:9092').split(','),
});

const producer = kafka.producer();

async function sendTestMessages() {
  try {
    await producer.connect();
    console.log('✓ Producer connected to Kafka');

    // Test Email Message
    const emailMessage = {
      type: 'email',
      messageId: `test-email-${Date.now()}`,
      timestamp: new Date().toISOString(),
      recipient: 'test@example.com',
      subject: 'Test Email from Kafka',
      templateName: 'otp',
      fromName: 'Neosenth Auth',
      fromEmail: 'no-reply@neosenth.com',
      data: {
        otp: '123456',
        userName: 'Test User',
        companyName: 'NEOSENTH',
        expiryMinutes: 10,
      },
    };

    console.log('\n📧 Sending email notification...');
    await producer.send({
      topic: 'email-notifications',
      messages: [
        {
          key: emailMessage.messageId,
          value: JSON.stringify(emailMessage),
        },
      ],
    });
    console.log('✓ Email notification sent');

    // Test SMS Message
    const smsMessage = {
      type: 'sms',
      messageId: `test-sms-${Date.now()}`,
      timestamp: new Date().toISOString(),
      recipient: '+916302982475',
      templateName: 'NEOSENTH_SMS_OTP',
      data: {
        otp: '654321',
        expiryMinutes: 5,
      },
    };

    console.log('\n📱 Sending SMS notification...');
    await producer.send({
      topic: 'sms-notifications',
      messages: [
        {
          key: smsMessage.messageId,
          value: JSON.stringify(smsMessage),
        },
      ],
    });
    console.log('✓ SMS notification sent');

    console.log('\n✅ All test messages sent successfully!');
    console.log('Check your consumer logs to see the messages being processed.');

    await producer.disconnect();
  } catch (error) {
    console.error('❌ Error sending test messages:', error);
    process.exit(1);
  }
}

sendTestMessages();
