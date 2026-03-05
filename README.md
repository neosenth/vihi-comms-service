# VIHI Comms Service

A lightweight, production-ready NATS JetStream consumer service for handling email and SMS notifications with support for custom templates and providers.

## Features

- **NATS Consumer**: Subscribes to multiple subjects for email and SMS notifications
- **Email Support**: SMTP integration with customizable HTML templates (Handlebars)
- **SMS Support**: 2Factor API integration for OTP and transactional SMS
- **Template System**: Pre-built templates for OTP, welcome emails, password reset
- **Type-Safe**: Full TypeScript support with comprehensive type definitions
- **Graceful Shutdown**: Proper handling of shutdown signals
- **Error Handling**: Robust error handling and logging

## Message Structure

### Unified Notification Format

#### Email Notification

**CloudEvent Message:**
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

**CloudEvent Message:**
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
# Start NATS and other services
docker compose up -d

# Provision required JetStream stream
nats --server nats://localhost:4222 stream add NOTIFICATION_COMMANDS \
  --subjects "vihi.notification.email.commands.v1" "vihi.notification.sms.commands.v1" \
  --storage file --retention limits --defaults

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
import { connect, StringCodec } from 'nats';

const nc = await connect({ servers: ['nats://localhost:4222'] });
const js = nc.jetstream();
const codec = StringCodec();

// Send email notification
await js.publish('vihi.notification.email.commands.v1', codec.encode(JSON.stringify({
  specversion: '1.0',
  id: 'evt-email-1',
  source: 'my-app',
  type: 'vihi.notification.email.commands.v1',
  time: new Date().toISOString(),
  datacontenttype: 'application/json',
  data: {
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
    }
  })));

// Send SMS notification
await js.publish('vihi.notification.sms.commands.v1', codec.encode(JSON.stringify({
  specversion: '1.0',
  id: 'evt-sms-1',
  source: 'my-app',
  type: 'vihi.notification.sms.commands.v1',
  time: new Date().toISOString(),
  datacontenttype: 'application/json',
  data: {
      type: 'sms',
      messageId: 'unique-id',
      timestamp: new Date().toISOString(),
      recipient: '+916302982475',
      templateName: 'NEOSENTH_OTP',
      data: {
        otp: '123456',
        expiryMinutes: 10
      }
    }
  })));

await nc.drain();
```

## Monitoring

Check consumer status:

```bash
# List streams and consumers
nats --server nats://localhost:4222 stream ls
nats --server nats://localhost:4222 consumer ls NOTIFICATION_COMMANDS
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
NATS Subjects
    ├─ vihi.notification.email.commands.v1
    └─ vihi.notification.sms.commands.v1
    ↓
Consumer Service (this repo)
    ├─ Email Handler → Template Service → SMTP Server → 📧 Email
    └─ OTP Handler → SMS Service → 2Factor API → 📱 SMS
```

## Kubernetes deployment

This service is a **NATS-only consumer** and does not expose an HTTP server. In K8s manifests, **liveness and readiness probes are intentionally omitted**. To get Kubernetes to restart the pod on failure, you can add a minimal HTTP health endpoint to the service and then configure `livenessProbe` / `readinessProbe` in the deployment.

## License

ISC
