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
    "androidSmsRetrieverAppHash": "FA+9qCX9VSu"
  }
}
```

**Result:** SMS text message via 2Factor API:

```text
Use 123456 as one-time password to verify your mobile number with Neosenth.
{SMS_RETRIEVER_APP_HASH}
@neosenth.com #123456
```

### Available Templates

Located in `src/templates/email/`:
- **otp** - OTP verification (default)
- **welcome** - Welcome new users
- **password_reset** - Password reset with link
- **verification** - Email verification
- **custom** - Custom use case

### Template Variables

**OTP Template:**
- Email: `otp` (required), `userName`, `companyName`, `expiryMinutes`
- SMS: `otp` (required), `androidSmsRetrieverAppHash` (optional). If present, the hash must exist in `SMS_RETRIEVER_ALLOWED_APP_HASHES`; otherwise the service uses `SMS_RETRIEVER_APP_HASH`.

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

### SMS OTP Autofill Configuration

OTP SMS messages are built by the comms service with this exact body:

```text
Use {OTP} as one-time password to verify your mobile number with Neosenth.
{APP_HASH}
@neosenth.com #{OTP}
```

Environment variables:

- `TWO_FACTOR_R1_URL` is the 2Factor endpoint, normally `https://2factor.in/API/R1/`.
- `TWO_FACTOR_SMS_MODULE` is `TRANS_SMS`.
- `TWO_FACTOR_SENDER_ID` is `NEOSNT`.
- `TWO_FACTOR_PEID` is `1201176501431605595`.
- `TWO_FACTOR_CTID` is `1207177740894917588`.
- `SMS_RETRIEVER_APP_HASH` is the default 11-character Android SMS Retriever app hash for this deployment.
- `SMS_RETRIEVER_ALLOWED_APP_HASHES` is an optional comma-separated allowlist of 11-character hashes that clients may request.

The default hash is always allowlisted automatically. Add debug, internal testing, and Play signing hashes to the allowlist for the relevant environment so the app can send its current hash and the backend can validate it before sending SMS.

2Factor receives the SMS as a `POST` to `https://2factor.in/API/R1/` with form-encoded fields:

- `module=TRANS_SMS`
- `apikey={TWO_FACTOR_API_KEY}`
- `to={phone_without_plus}`
- `from=NEOSNT`
- `msg={fixed_sms_body}`
- `peid=1201176501431605595`
- `ctid=1207177740894917588`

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
        androidSmsRetrieverAppHash: 'FA+9qCX9VSu',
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
Fixed Android/iOS OTP autofill text:
```
Use 123456 as one-time password to verify your mobile number with Neosenth.
{SMS_RETRIEVER_APP_HASH}
@neosenth.com #123456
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
