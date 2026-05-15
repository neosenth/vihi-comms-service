import axios, { AxiosInstance } from 'axios';
import { SmsNotification, ServiceResponse } from '../types';
import {
  getSmsTemplateConfig,
  isValidSmsTemplateName,
  getValidSmsTemplateNames,
} from '../config/templates.config';
import { isMockMode } from '../config/mock.config';

/**
 * 2Factor SMS Service Configuration
 */
interface SmsConfig {
  apiKey: string;
  baseUrl: string;
  r1Url: string;
  smsModule: string;
  senderId: string;
  peid: string;
  ctid: string;
  otpAppHash: string;
  allowedOtpAppHashes: Set<string>;
}

/**
 * SMS Service
 * Handles sending SMS via 2Factor API
 *
 * Uses template configuration to determine which endpoint to use:
 * - OTP templates (isOtp: true): Build fixed Android/iOS autofill message, then use 2Factor R1 Transactional SMS API
 * - Transactional templates (isOtp: false): Use 2Factor R1 Transactional SMS API
 */
export class SmsService {
  private config: SmsConfig;
  private axiosInstance: AxiosInstance;

  private static requireEnv(name: string): string {
    const value = process.env[name]?.trim();
    if (!value) {
      throw new Error(`[SMS Service] Missing required environment variable: ${name}`);
    }
    return value;
  }

  private static assertValidOtpAppHash(value: string, name: string): void {
    if (!/^\S{11}$/.test(value)) {
      throw new Error(
        `[SMS Service] ${name} must contain 11-character Android SMS Retriever app hashes`
      );
    }
  }

  private static getOtpAppHashConfig(
    mock: boolean
  ): { defaultHash: string; allowedHashes: Set<string> } {
    const defaultHash =
      process.env.SMS_RETRIEVER_APP_HASH?.trim() ||
      process.env.ANDROID_SMS_RETRIEVER_APP_HASH?.trim() ||
      process.env.APP_HASH?.trim();

    const resolvedDefaultHash = defaultHash || (mock ? 'APP_HASH' : '');
    if (!resolvedDefaultHash) {
      throw new Error(
        '[SMS Service] Missing required environment variable: SMS_RETRIEVER_APP_HASH'
      );
    }

    if (!mock) {
      SmsService.assertValidOtpAppHash(
        resolvedDefaultHash,
        'SMS_RETRIEVER_APP_HASH'
      );
    }

    const allowedHashes = new Set<string>([resolvedDefaultHash]);
    const allowedEnv = process.env.SMS_RETRIEVER_ALLOWED_APP_HASHES?.trim();
    if (allowedEnv) {
      for (const hash of allowedEnv.split(',').map((entry) => entry.trim())) {
        if (!hash) continue;
        if (!mock) {
          SmsService.assertValidOtpAppHash(
            hash,
            'SMS_RETRIEVER_ALLOWED_APP_HASHES'
          );
        }
        allowedHashes.add(hash);
      }
    }

    return { defaultHash: resolvedDefaultHash, allowedHashes };
  }

  constructor() {
    const mock = isMockMode();
    const otpAppHashConfig = SmsService.getOtpAppHashConfig(mock);
    this.config = {
      apiKey: mock ? (process.env.TWO_FACTOR_API_KEY || 'mock-api-key') : SmsService.requireEnv('TWO_FACTOR_API_KEY'),
      baseUrl: process.env.TWO_FACTOR_BASE_URL || 'https://2factor.in/API/V1',
      r1Url: process.env.TWO_FACTOR_R1_URL || 'https://2factor.in/API/R1/',
      smsModule: process.env.TWO_FACTOR_SMS_MODULE || 'TRANS_SMS',
      senderId: process.env.TWO_FACTOR_SENDER_ID || 'NEOSNT',
      peid: mock ? (process.env.TWO_FACTOR_PEID || 'mock-peid') : SmsService.requireEnv('TWO_FACTOR_PEID'),
      ctid: mock ? (process.env.TWO_FACTOR_CTID || 'mock-ctid') : SmsService.requireEnv('TWO_FACTOR_CTID'),
      otpAppHash: otpAppHashConfig.defaultHash,
      allowedOtpAppHashes: otpAppHashConfig.allowedHashes,
    };

    this.axiosInstance = axios.create({
      baseURL: this.config.baseUrl,
      timeout: 10000,
      headers: {
        'Content-Type': 'application/json',
      },
    });

    if (mock) {
      console.log('[SMS Service] MOCK mode enabled - SMS will not be sent');
    } else {
      console.log('[SMS Service] Initialized with 2Factor API');
    }
  }

  /**
   * Create error response and log it
   */
  private createErrorResponse(
    errorMessage: string,
    recipient: string,
    details?: any
  ): ServiceResponse {
    console.error('[SMS Service] Error:', {
      recipient,
      error: errorMessage,
      details,
    });

    return {
      success: false,
      error: errorMessage,
      details,
    };
  }

  /**
   * Send SMS notification
   */
  public async sendSms(notification: SmsNotification): Promise<ServiceResponse> {
    if (isMockMode()) {
      const mockMessageId = `mock-sms-${Date.now()}`;
      console.log('[SMS Service] [MOCK] Incoming SMS request:', JSON.stringify({
        recipient: notification.recipient,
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

    console.log(`[SMS Service] Sending SMS to ${notification.recipient}`);
    console.log(`[SMS Service] Template: ${notification.templateName}`);

    // Validate template exists in config
    if (!isValidSmsTemplateName(notification.templateName)) {
      const validTemplates = getValidSmsTemplateNames();
      return this.createErrorResponse(
        `Invalid SMS template: '${notification.templateName}'. Valid templates: ${validTemplates.join(', ')}`,
        notification.recipient,
        {
          errorType: 'SMS_TEMPLATE_NOT_FOUND_ERROR',
          templateName: notification.templateName,
          validTemplates,
        }
      );
    }

    // Get template configuration
    const templateConfig = getSmsTemplateConfig(notification.templateName);
    if (!templateConfig) {
      return this.createErrorResponse(
        `SMS template configuration not found: '${notification.templateName}'`,
        notification.recipient,
        {
          errorType: 'SMS_TEMPLATE_CONFIG_ERROR',
          templateName: notification.templateName,
        }
      );
    }

    // Validate required data based on template type
    if (templateConfig.isOtp && !notification.data.otp) {
      return this.createErrorResponse(
        `OTP is required for OTP template '${notification.templateName}'`,
        notification.recipient,
        {
          errorType: 'SMS_VALIDATION_ERROR',
          templateName: notification.templateName,
          missingField: 'otp',
        }
      );
    }

    if (templateConfig.isOtp && !/^\d{6}$/.test(notification.data.otp!)) {
      return this.createErrorResponse(
        `OTP must be a 6-digit code for OTP template '${notification.templateName}'`,
        notification.recipient,
        {
          errorType: 'SMS_VALIDATION_ERROR',
          templateName: notification.templateName,
          invalidField: 'otp',
        }
      );
    }

    const requestedOtpAppHash = notification.data.androidSmsRetrieverAppHash?.trim();
    const resolvedOtpAppHash = requestedOtpAppHash || this.config.otpAppHash;
    if (templateConfig.isOtp && !this.config.allowedOtpAppHashes.has(resolvedOtpAppHash)) {
      return this.createErrorResponse(
        `Android SMS Retriever app hash is not allowlisted for OTP template '${notification.templateName}'`,
        notification.recipient,
        {
          errorType: 'SMS_VALIDATION_ERROR',
          templateName: notification.templateName,
          invalidField: 'androidSmsRetrieverAppHash',
        }
      );
    }

    if (!templateConfig.isOtp && !notification.data.message) {
      return this.createErrorResponse(
        `Message content is required for transactional SMS template '${notification.templateName}'`,
        notification.recipient,
        {
          errorType: 'SMS_VALIDATION_ERROR',
          templateName: notification.templateName,
          missingField: 'message',
        }
      );
    }

    // Format phone number (remove + if present, 2Factor expects without +)
    const phoneNumber = notification.recipient.replace('+', '');

    try {
      let response;

      // OTP templates use the fixed autofill body; all SMS sends go through the transactional endpoint.
      if (templateConfig.isOtp) {
        console.log('[SMS Service] Using OTP autofill transactional endpoint');
        response = await this.sendOtpAutofillSms(
          phoneNumber,
          notification.data.otp!,
          templateConfig.file,
          resolvedOtpAppHash
        );
      } else {
        console.log('[SMS Service] Using Transactional SMS endpoint');
        response = await this.sendTransactionalSms(
          phoneNumber,
          notification.data.message!,
          templateConfig.file
        );
      }

      console.log('[SMS Service] SMS sent successfully:', {
        messageId: notification.messageId,
        recipient: notification.recipient,
        status: response.Status,
        endpoint: templateConfig.isOtp ? 'OTP_AUTOFILL_TRANSACTIONAL' : 'Transactional',
      });

      return {
        success: response.Status === 'Success',
        messageId: response.Details || notification.messageId,
        details: response,
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      return this.createErrorResponse(
        `Failed to send SMS: ${errorMessage}`,
        notification.recipient,
        {
          errorType: 'SMS_API_ERROR',
          apiError: axios.isAxiosError(error) ? error.response?.data : undefined,
        }
      );
    }
  }

  /**
   * Build the fixed cross-platform OTP autofill message.
   */
  private buildOtpAutofillMessage(otp: string, appHash: string): string {
    return `Use ${otp} as one-time password to verify your mobile number with Neosenth.\n${appHash}\n@neosenth.com #${otp}`;
  }

  /**
   * Send OTP SMS using the exact Android SMS Retriever and iOS domain-bound format.
   */
  private async sendOtpAutofillSms(
    phoneNumber: string,
    otp: string,
    senderName: string,
    appHash: string
  ): Promise<any> {
    console.log('[SMS Service] OTP autofill SMS API request issued');
    return this.sendTransactionalSms(
      phoneNumber,
      this.buildOtpAutofillMessage(otp, appHash),
      senderName
    );
  }

  /**
   * Send transactional SMS using 2Factor R1 Transactional SMS API.
   * Endpoint: POST https://2factor.in/API/R1/
   */
  private async sendTransactionalSms(
    phoneNumber: string,
    message: string,
    templateName: string
  ): Promise<any> {
    const payload = new URLSearchParams({
      module: this.config.smsModule,
      apikey: this.config.apiKey,
      to: phoneNumber,
      from: this.config.senderId || templateName,
      msg: message,
      peid: this.config.peid,
      ctid: this.config.ctid,
    });

    console.log(`[SMS Service] Transactional SMS API request`);

    const response = await axios.post(this.config.r1Url, payload, {
      timeout: 10000,
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
    });
    return response.data;
  }

  /**
   * Send test SMS
   */
  public async sendTestSms(phoneNumber: string): Promise<ServiceResponse> {
    const testNotification: SmsNotification = {
      type: 'sms',
      messageId: `test-${Date.now()}`,
      timestamp: new Date().toISOString(),
      recipient: phoneNumber,
      templateName: 'NEOSENTH_OTP',
      data: {
        otp: '123456',
      },
    };

    return this.sendSms(testNotification);
  }

  /**
   * Verify OTP (if needed)
   * 2Factor provides OTP verification API
   */
  public async verifyOtp(sessionId: string, otp: string): Promise<ServiceResponse> {
    if (isMockMode()) {
      console.log('[SMS Service] [MOCK] OTP verify request:', JSON.stringify({ sessionId, otp }, null, 2));
      return { success: true, details: { mocked: true } };
    }

    try {
      const url = `/${this.config.apiKey}/SMS/VERIFY/${sessionId}/${otp}`;
      console.log('[SMS Service] OTP verification request issued');
      const response = await this.axiosInstance.get(url);

      return {
        success: response.data.Status === 'Success',
        details: response.data,
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      console.error('[SMS Service] OTP verification error:', errorMessage);
      return {
        success: false,
        error: errorMessage,
      };
    }
  }
}

// Export singleton instance
export const smsService = new SmsService();
