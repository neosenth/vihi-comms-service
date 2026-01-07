import { KafkaMessage } from 'kafkajs';
import { EmailNotification, ServiceResponse } from '../types';
import { emailService } from '../services/email.service';

/**
 * Email Handler
 * Processes email notification messages from Kafka
 */

export async function handleEmailMessage(message: KafkaMessage): Promise<ServiceResponse> {
  try {
    const notification: EmailNotification = JSON.parse(message.value!.toString());

    console.log('[Email Handler] Processing email notification:', {
      messageId: notification.messageId,
      recipient: notification.recipient,
      templateName: notification.templateName,
      timestamp: notification.timestamp,
    });

    // Validate notification
    if (!notification.recipient) {
      throw new Error('Recipient email is required');
    }

    if (!notification.subject) {
      throw new Error('Email subject is required');
    }

    if (!notification.templateName) {
      throw new Error('Template name is required');
    }

    // Send email
    const result = await emailService.sendEmail(notification);

    if (result.success) {
      console.log('[Email Handler] Email sent successfully:', {
        messageId: notification.messageId,
        emailMessageId: result.messageId,
      });
    } else {
      console.error('[Email Handler] Failed to send email:', {
        messageId: notification.messageId,
        error: result.error,
      });
    }

    return result;
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    console.error('[Email Handler] Error processing email:', errorMessage);

    return {
      success: false,
      error: errorMessage,
    };
  }
}
