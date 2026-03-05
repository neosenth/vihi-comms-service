import nodemailer, { Transporter } from 'nodemailer';
import { EmailNotification, ServiceResponse } from '../types';
import { templateService } from './template.service';
import { isMockMode } from '../config/mock.config';

/**
 * Email Service Configuration
 */
interface EmailConfig {
  host: string;
  port: number;
  secure: boolean; // true for 465, false for other ports (587 with STARTTLS)
  rejectUnauthorized: boolean;
  auth: {
    user: string;
    pass: string;
  };
  from: string;
}

/**
 * Email Service
 * Handles sending emails via SMTP using nodemailer
 */
export class EmailService {
  private transporter: Transporter | null;
  private config: EmailConfig;

  private static requireEnv(name: string): string {
    const value = process.env[name]?.trim();
    if (!value) {
      throw new Error(`[Email Service] Missing required environment variable: ${name}`);
    }
    return value;
  }

  constructor() {
    const mock = isMockMode();
    this.config = {
      host: process.env.SMTP_HOST || 'smtp.xsenth.com',
      port: parseInt(process.env.SMTP_PORT || '587', 10),
      secure: process.env.SMTP_SECURE === 'true', // false for 587 (STARTTLS), true for 465 (implicit TLS)
      rejectUnauthorized: process.env.SMTP_TLS_INSECURE_SKIP_VERIFY !== 'true',
      auth: {
        user: mock ? (process.env.SMTP_USER || 'mock-user') : EmailService.requireEnv('SMTP_USER'),
        pass: mock ? (process.env.SMTP_PASSWORD || 'mock-password') : EmailService.requireEnv('SMTP_PASSWORD'),
      },
      from: process.env.SMTP_FROM || 'no-reply@neosenth.com',
    };

    if (mock) {
      this.transporter = null;
      console.log('[Email Service] MOCK mode enabled - emails will not be sent');
    } else {
      this.transporter = this.createTransporter();
      this.verifyConnection();
    }
  }

  /**
   * Create nodemailer transporter
   */
  private createTransporter(): Transporter {
    return nodemailer.createTransport({
      host: this.config.host,
      port: this.config.port,
      secure: this.config.secure,
      auth: this.config.auth,
      tls: {
        rejectUnauthorized: this.config.rejectUnauthorized,
      },
    });
  }

  /**
   * Verify SMTP connection (skipped in mock mode)
   */
  private async verifyConnection(): Promise<void> {
    if (!this.transporter) return;
    try {
      await this.transporter.verify();
      console.log('[Email Service] SMTP connection verified successfully');
      console.log(`[Email Service] Connected to ${this.config.host}:${this.config.port}`);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      console.error('[Email Service] SMTP connection failed:', errorMessage);
      console.error('[Email Service] Please check your SMTP configuration');
    }
  }

  /**
   * Build the "from" address for the email
   */
  private buildFromAddress(notification: EmailNotification): string {
    // Priority: fromName + fromEmail > fromEmail > config default
    if (notification.fromName && notification.fromEmail) {
      return `"${notification.fromName}" <${notification.fromEmail}>`;
    }
    if (notification.fromEmail) {
      return notification.fromEmail;
    }
    return this.config.from;
  }

  /**
   * Send email notification
   */
  public async sendEmail(notification: EmailNotification): Promise<ServiceResponse> {
    if (isMockMode()) {
      const mockMessageId = `mock-email-${Date.now()}`;
      console.log('[Email Service] [MOCK] Incoming email request:', JSON.stringify({
        recipient: notification.recipient,
        subject: notification.subject,
        templateName: notification.templateName,
        data: notification.data,
        messageId: notification.messageId,
      }, null, 2));
      return {
        success: true,
        messageId: mockMessageId,
        details: { mocked: true },
      };
    }

    try {
      console.log(`[Email Service] Sending email to ${notification.recipient}`);
      console.log(`[Email Service] Template: ${notification.templateName}`);

      // Render HTML template
      const html = templateService.render(notification.templateName as any, notification.data);

      // Build from address
      const fromAddress = this.buildFromAddress(notification);

      // Send email
      const info = await this.transporter!.sendMail({
        from: fromAddress,
        to: notification.recipient,
        subject: notification.subject,
        html: html,
      });

      console.log('[Email Service] Email sent successfully:', {
        messageId: info.messageId,
        recipient: notification.recipient,
        accepted: info.accepted,
      });

      return {
        success: true,
        messageId: info.messageId,
        details: {
          accepted: info.accepted,
          rejected: info.rejected,
        },
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      console.error('[Email Service] Error sending email:', {
        recipient: notification.recipient,
        error: errorMessage,
      });

      return {
        success: false,
        error: errorMessage,
      };
    }
  }

  /**
   * Send test email
   */
  public async sendTestEmail(to: string): Promise<ServiceResponse> {
    const testNotification: EmailNotification = {
      type: 'email',
      messageId: `test-${Date.now()}`,
      timestamp: new Date().toISOString(),
      recipient: to,
      templateName: 'NEOSENTH_OTP',
      subject: 'Test Email from VIHI Comms Service',
      data: {
        otp: '123456',
        userName: 'Test User',
        companyName: 'NEOSENTH',
        expiryMinutes: 10,
      },
    };

    return this.sendEmail(testNotification);
  }

  /**
   * Close transporter connection
   */
  public close(): void {
    if (this.transporter) {
      this.transporter.close();
      console.log('[Email Service] SMTP connection closed');
    }
  }
}

// Export singleton instance
export const emailService = new EmailService();
