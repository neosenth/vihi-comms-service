import axios, { AxiosInstance } from 'axios';
import { SmsNotification, ServiceResponse } from '../types';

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
 */
export class SmsService {
  private config: SmsConfig;
  private axiosInstance: AxiosInstance;

  constructor() {
    this.config = {
      apiKey: process.env.TWO_FACTOR_API_KEY || 'eea63388-29f7-11ec-a13b-0200cd936042',
      baseUrl: process.env.TWO_FACTOR_BASE_URL || 'https://2factor.in/API/V1',
    };

    this.axiosInstance = axios.create({
      baseURL: this.config.baseUrl,
      timeout: 10000,
      headers: {
        'Content-Type': 'application/json',
      },
    });

    console.log('[SMS Service] Initialized with 2Factor API');
  }

  /**
   * Check if this is an OTP notification
   */
  private isOtpNotification(notification: SmsNotification): boolean {
    // Check templateName for OTP-related templates
    const lowerName = notification.templateName.toLowerCase();
    if (lowerName.includes('otp') || lowerName.includes('verification')) {
      return true;
    }
    // Default to OTP if otp is present in data
    return !!notification.data.otp;
  }

  /**
   * Send SMS notification
   */
  public async sendSms(notification: SmsNotification): Promise<ServiceResponse> {
    try {
      console.log(`[SMS Service] Sending SMS to ${notification.recipient}`);
      console.log(`[SMS Service] Template: ${notification.templateName}`);

      // Format phone number (remove + if present, 2Factor expects without +)
      const phoneNumber = notification.recipient.replace('+', '');

      let response;

      // Send based on whether this is an OTP notification
      if (this.isOtpNotification(notification) && notification.data.otp) {
        response = await this.sendOtpSmsWithTemplate(phoneNumber, notification.data.otp, notification.templateName);
      } else {
        response = await this.sendTransactionalSms(phoneNumber, notification.data.message || '', notification.templateName);
      }

      console.log('[SMS Service] SMS sent successfully:', {
        messageId: notification.messageId,
        recipient: notification.recipient,
        status: response.Status,
      });

      return {
        success: response.Status === 'Success',
        messageId: response.Details || notification.messageId,
        details: response,
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      console.error('[SMS Service] Error sending SMS:', {
        recipient: notification.recipient,
        error: errorMessage,
      });

      return {
        success: false,
        error: errorMessage,
        details: axios.isAxiosError(error) ? error.response?.data : undefined,
      };
    }
  }

  /**
   * Send OTP SMS using specified template
   */
  private async sendOtpSmsWithTemplate(phoneNumber: string, otp: string, templateName: string): Promise<any> {
    // 2Factor OTP API format:
    // GET /API/V1/{api_key}/SMS/{phone_number}/{otp}/{template_name}
    const url = `/${this.config.apiKey}/SMS/${phoneNumber}/${otp}/${templateName}`;

    console.log(`[SMS Service] Sending OTP via 2Factor: ${url}`);

    const response = await this.axiosInstance.get(url);
    return response.data;
  }

  /**
   * Send transactional SMS
   */
  private async sendTransactionalSms(phoneNumber: string, message: string, templateName: string): Promise<any> {
    // 2Factor Transactional SMS API
    // POST /API/V1/{api_key}/ADDON_SERVICES/SEND/TSMS
    const url = `/${this.config.apiKey}/ADDON_SERVICES/SEND/TSMS`;

    const payload = {
      From: templateName,
      To: phoneNumber,
      Msg: message,
    };

    console.log(`[SMS Service] Sending transactional SMS via 2Factor`);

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
      templateName: 'NEOSENTH_SMS_OTP',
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
    try {
      const url = `/${this.config.apiKey}/SMS/VERIFY/${sessionId}/${otp}`;
      const response = await this.axiosInstance.get(url);

      return {
        success: response.data.Status === 'Success',
        details: response.data,
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      return {
        success: false,
        error: errorMessage,
      };
    }
  }
}

// Export singleton instance
export const smsService = new SmsService();
