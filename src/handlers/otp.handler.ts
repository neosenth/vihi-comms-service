import { KafkaMessage } from 'kafkajs';
import { NotificationMessage, ServiceResponse } from '../types';
import { emailService } from '../services/email.service';
import { smsService } from '../services/sms.service';

/**
 * OTP/Notification Handler
 * Processes both email and SMS notification messages from Kafka
 * Routes to appropriate service based on notification type
 */

export async function handleOtpMessage(message: KafkaMessage): Promise<ServiceResponse> {
  try {
    const notification: NotificationMessage = JSON.parse(message.value!.toString());

    console.log('[OTP Handler] Processing notification:', {
      messageId: notification.messageId,
      type: notification.type,
      recipient: notification.recipient,
      timestamp: notification.timestamp,
    });

    // Route to appropriate service based on type
    let result: ServiceResponse;

    if (notification.type === 'email') {
      // Validate email notification
      if (!notification.subject) {
        throw new Error('Email subject is required');
      }

      if (!notification.templateName) {
        throw new Error('Email templateName is required');
      }

      result = await emailService.sendEmail(notification);
    } else if (notification.type === 'sms') {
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

      result = await smsService.sendSms(notification);
    } else {
      throw new Error(`Unknown notification type: ${(notification as any).type}`);
    }

    if (result.success) {
      console.log('[OTP Handler] Notification sent successfully:', {
        messageId: notification.messageId,
        type: notification.type,
      });
    } else {
      console.error('[OTP Handler] Failed to send notification:', {
        messageId: notification.messageId,
        type: notification.type,
        error: result.error,
      });
    }

    return result;
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    console.error('[OTP Handler] Error processing notification:', errorMessage);

    return {
      success: false,
      error: errorMessage,
    };
  }
}
