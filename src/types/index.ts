// ============================================
// Communication Message Types
// ============================================

/**
 * Base notification message structure
 */
export interface BaseNotification {
  messageId: string;
  timestamp: string;
  metadata?: Record<string, any>;
}

/**
 * Email notification
 *
 * Available template names (from templates.config.ts):
 * - NEOSENTH_OTP: OTP verification emails
 * - NEOSENTH_WELCOME: Welcome email for new users
 * - NEOSENTH_PASSWORD_RESET: Password reset emails
 */
export interface EmailNotification extends BaseNotification {
  type: 'email';
  recipient: string; // Email address
  templateName: string; // Template name (e.g., 'NEOSENTH_OTP', 'NEOSENTH_WELCOME', 'NEOSENTH_PASSWORD_RESET')
  subject: string;
  fromName?: string; // Sender display name
  fromEmail?: string; // Sender email address
  data: {
    otp?: string;
    userName?: string;
    companyName?: string;
    resetLink?: string;
    verificationLink?: string;
    expiryMinutes?: number;
    [key: string]: any; // Additional template data
  };
}

/**
 * SMS notification
 */
export interface SmsNotification extends BaseNotification {
  type: 'sms';
  recipient: string; // Phone number with country code (e.g., +916302982475)
  templateName: string; // Template name (e.g., 'NEOSENTH_OTP')
  data: {
    otp?: string;
    androidSmsRetrieverAppHash?: string;
    message?: string;
    expiryMinutes?: number;
    [key: string]: any;
  };
}

/**
 * Unified notification message
 */
export type NotificationMessage = EmailNotification | SmsNotification;

// ============================================
// Messaging Configuration Types
// ============================================

export interface NatsConfig {
  servers: string[];
  authToken: string;
  name: string;
  timeout: number;
  maxReconnectAttempts: number;
  reconnectTimeWait: number;
}

export interface ConsumerConfig {
  durableName: string;
  maxDeliverAttempts: number;
}

export interface Subjects {
  email: string;
  sms: string;
  emailDlq: string;
  smsDlq: string;
}

// ============================================
// Service Response Types
// ============================================

export interface ServiceResponse {
  success: boolean;
  messageId?: string;
  error?: string;
  details?: any;
}

export interface DlqEnvelope {
  specversion: '1.0';
  type: string;
  source: string;
  id: string;
  time: string;
  data: {
    kind: 'email' | 'sms';
    originalSubject: string;
    dlqSubject: string;
    originalPayload: string;
    error: string;
    retryable: boolean;
    failureType: 'handler_failure' | 'runtime_failure';
    deliveryAttempts: number;
    details?: any;
  };
}
