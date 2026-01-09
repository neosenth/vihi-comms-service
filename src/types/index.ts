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
// Kafka Configuration Types
// ============================================

export interface KafkaConfig {
  clientId: string;
  brokers: string[];
  connectionTimeout: number;
  requestTimeout: number;
}

export interface ConsumerConfig {
  groupId: string;
  sessionTimeout: number;
  heartbeatInterval: number;
}

export interface Topics {
  email: string;
  sms: string;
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
