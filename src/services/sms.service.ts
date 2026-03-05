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
}

/**
 * SMS Service
 * Handles sending SMS via 2Factor API
 *
 * Uses template configuration to determine which endpoint to use:
 * - OTP templates (isOtp: true): Use 2Factor OTP API endpoint
 * - Transactional templates (isOtp: false): Use 2Factor Transactional SMS API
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

  constructor() {
    const mock = isMockMode();
    this.config = {
      apiKey: mock ? (process.env.TWO_FACTOR_API_KEY || 'mock-api-key') : SmsService.requireEnv('TWO_FACTOR_API_KEY'),
      baseUrl: process.env.TWO_FACTOR_BASE_URL || 'https://2factor.in/API/V1',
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

      // Use OTP endpoint for OTP templates, transactional for others
      if (templateConfig.isOtp) {
        console.log('[SMS Service] Using OTP endpoint');
        response = await this.sendOtpSms(phoneNumber, notification.data.otp!, templateConfig.file);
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
        endpoint: templateConfig.isOtp ? 'OTP' : 'Transactional',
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
   * Send OTP SMS using 2Factor OTP API
   * Endpoint: GET /API/V1/{api_key}/SMS/{phone_number}/{otp}/{template_name}
   */
  private async sendOtpSms(
    phoneNumber: string,
    otp: string,
    twoFactorTemplateName: string
  ): Promise<any> {
    const url = `/${this.config.apiKey}/SMS/${phoneNumber}/${otp}/${twoFactorTemplateName}`;

    console.log('[SMS Service] OTP API request issued');

    const response = await this.axiosInstance.get(url);
    return response.data;
  }

  /**
   * Send transactional SMS using 2Factor Transactional API
   * Endpoint: POST /API/V1/{api_key}/ADDON_SERVICES/SEND/TSMS
   */
  private async sendTransactionalSms(
    phoneNumber: string,
    message: string,
    templateName: string
  ): Promise<any> {
    const url = `/${this.config.apiKey}/ADDON_SERVICES/SEND/TSMS`;

    const payload = {
      From: templateName,
      To: phoneNumber,
      Msg: message,
    };

    console.log(`[SMS Service] Transactional SMS API request`);

    const response = await this.axiosInstance.post(url, payload);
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
