import { KafkaMessage } from 'kafkajs';
import { SmsNotification, ServiceResponse } from '../types';
import { smsService } from '../services/sms.service';

/**
 * SMS Handler
 * Processes SMS notification messages from Kafka
 */

export async function handleSmsMessage(message: KafkaMessage): Promise<ServiceResponse> {
  try {
    const notification: SmsNotification = JSON.parse(message.value!.toString());

    console.log('[SMS Handler] Processing notification:', {
      messageId: notification.messageId,
      type: notification.type,
      recipient: notification.recipient,
      timestamp: notification.timestamp,
    });

    // Validate SMS notification
    if (!notification.recipient) {
      throw new Error('Phone number is required');
    }

    if (!notification.templateName) {
      throw new Error('SMS templateName is required');
    }

    if (!notification.data.otp && !notification.data.message) {
      throw new Error('OTP or message content is required');
    }

    const result = await smsService.sendSms(notification);

    if (result.success) {
      console.log('[SMS Handler] SMS sent successfully:', {
        messageId: notification.messageId,
        recipient: notification.recipient,
      });
    } else {
      console.error('[SMS Handler] Failed to send SMS:', {
        messageId: notification.messageId,
        recipient: notification.recipient,
        error: result.error,
      });
    }

    return result;
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    console.error('[SMS Handler] Error processing notification:', errorMessage);

    return {
      success: false,
      error: errorMessage,
    };
  }
}

