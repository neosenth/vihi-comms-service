# VIHI Comms Service

A lightweight, production-ready Kafka consumer service for handling email and SMS notifications with support for custom templates and providers.

## Features

- **Kafka Consumer**: Subscribes to multiple topics for email and SMS notifications
- **Email Support**: SMTP integration with customizable HTML templates (Handlebars)
- **SMS Support**: 2Factor API integration for OTP and transactional SMS
- **Template System**: Pre-built templates for OTP, welcome emails, password reset
- **Type-Safe**: Full TypeScript support with comprehensive type definitions
- **Graceful Shutdown**: Proper handling of shutdown signals
- **Error Handling**: Robust error handling and logging

## Message Structure

### Unified Notification Format

#### Email Notification

**Kafka Message:**
```json
{
  "type": "email",
  "messageId": "unique-message-id",
  "timestamp": "2024-01-06T10:00:00Z",
  "recipient": "user@example.com",
  "subject": "Your OTP Code",
  "fromName": "Neosenth Auth",
  "fromEmail": "no-reply@neosenth.com",
  "templateName": "NEOSENTH_EMAIL_OTP",
  "data": {
    "otp": "123456",
    "userName": "John Doe",
    "companyName": "NEOSENTH",
    "expiryMinutes": 10
  }
}
```

**Result:** Beautiful HTML email with purple gradient header, centered OTP code, and security warning.

#### SMS Notification

**Kafka Message:**
```json
{
  "type": "sms",
  "messageId": "unique-message-id",
  "timestamp": "2024-01-06T10:00:00Z",
  "recipient": "+916302982475",
  "templateName": "NEOSENTH_OTP",
  "data": {
    "otp": "123456",
    "expiryMinutes": 10
  }
}
```

**Result:** SMS text message via 2Factor API: "Your OTP is 123456. Valid for 10 minutes. - NEOSENTH"

### Available Templates

Located in `src/templates/email/`:
- **otp** - OTP verification (default)
- **welcome** - Welcome new users
- **password_reset** - Password reset with link
- **verification** - Email verification
- **custom** - Custom use case

### Template Variables

**OTP Template:**
- `otp` (required), `userName`, `companyName`, `expiryMinutes`

**Welcome Template:**
- `userName` (required), `companyName`, `verificationLink`

**Password Reset Template:**
- `userName` (required), `resetLink` (required), `expiryMinutes`, `companyName`

## Setup

### Installation

```bash
npm install

# Copy environment variables
cp .env.example .env
# Update .env with your credentials

# Copy docker compose configuration
cp docker-compose.example.yaml docker-compose.yaml
# Adjust docker-compose.yaml for your environment if needed
```

### Start Services

```bash
# Start Kafka and other services
docker compose up -d

# Create required Kafka topics
docker exec vihi-kafka kafka-topics --bootstrap-server localhost:9092 --create --topic email-notifications --partitions 1 --replication-factor 1 --if-not-exists
docker exec vihi-kafka kafka-topics --bootstrap-server localhost:9092 --create --topic sms-notifications --partitions 1 --replication-factor 1 --if-not-exists

# Start service
npm run dev
```

## Available Scripts

- `npm run dev` - Development with hot reload
- `npm run build` - Build for production
- `npm start` - Run production build

## Sending Messages

### Test Producer (Recommended)

Send test email and SMS notifications:

```bash
npx tsx examples/test-producer.ts
```

### From Your Application

```typescript
import { Kafka } from 'kafkajs';

const kafka = new Kafka({
  clientId: 'my-app',
  brokers: ['localhost:9092']
});

const producer = kafka.producer();
await producer.connect();

// Send email notification
await producer.send({
  topic: 'email-notifications',
  messages: [{
    value: JSON.stringify({
      type: 'email',
      messageId: 'unique-id',
      timestamp: new Date().toISOString(),
      recipient: 'user@example.com',
      subject: 'Your OTP',
      templateName: 'NEOSENTH_OTP',
      fromName: 'Neosenth Auth',
      fromEmail: 'no-reply@neosenth.com',
      data: {
        otp: '123456',
        userName: 'John Doe',
        companyName: 'NEOSENTH',
        expiryMinutes: 10
      }
    })
  }]
});

// Send SMS notification
await producer.send({
  topic: 'sms-notifications',
  messages: [{
    value: JSON.stringify({
      type: 'sms',
      messageId: 'unique-id',
      timestamp: new Date().toISOString(),
      recipient: '+916302982475',
      templateName: 'NEOSENTH_OTP',
      data: {
        otp: '123456',
        expiryMinutes: 10
      }
    })
  }]
});

await producer.disconnect();
```

## Monitoring

Check consumer status:

```bash
# List consumer groups
docker exec vihi-kafka kafka-consumer-groups --bootstrap-server localhost:9092 --list

# View consumer group details
docker exec vihi-kafka kafka-consumer-groups --bootstrap-server localhost:9092 --describe --group comms-service-group
```

## Message Output Preview

### Email Output
The consumer renders beautiful HTML emails with:
- 🎨 Purple gradient header with company branding
- 📍 Large, centered OTP code with letter spacing
- ⚠️ Security warning box
- 📧 Professional footer
- 📱 Mobile-responsive design

### SMS Output
Simple, clear text messages:
```
Your OTP is 123456. Valid for 10 minutes.
- NEOSENTH
```

## Architecture

```
Producer App
    ↓
Kafka Topics
    ├─ email-notifications
    └─ sms-notifications
    ↓
Consumer Service (this repo)
    ├─ Email Handler → Template Service → SMTP Server → 📧 Email
    └─ OTP Handler → SMS Service → 2Factor API → 📱 SMS
```

## Kubernetes deployment

This service is a **Kafka-only consumer** and does not expose an HTTP server. In K8s manifests, **liveness and readiness probes are intentionally omitted**. To get Kubernetes to restart the pod on failure, you can add a minimal HTTP health endpoint to the service and then configure `livenessProbe` / `readinessProbe` in the deployment.

## License

ISC
