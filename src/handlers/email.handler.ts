import { KafkaMessage } from 'kafkajs';
import { EmailNotification, ServiceResponse } from '../types';
import { emailService } from '../services/email.service';
import {
  isValidEmailTemplateName,
  getValidEmailTemplateNames,
  validateEmailTemplateVariables,
} from '../config/templates.config';

/**
 * Create error response and log it
 */
function createErrorResponse(
  errorMessage: string,
  errorType: string,
  details?: Record<string, any>
): ServiceResponse {
  console.error(`[Email Handler] ${errorType}:`, {
    message: errorMessage,
    ...details,
  });

  return {
    success: false,
    error: errorMessage,
    details: {
      errorType,
      ...details,
    },
  };
}

/**
 * Email Handler
 * Processes email notification messages from Kafka
 * Logs errors and returns error responses instead of throwing to allow continued message processing
 */
export async function handleEmailMessage(message: KafkaMessage): Promise<ServiceResponse> {
  let notification: EmailNotification;

  // Parse message
  try {
    // Parse message
    const parsedValue = JSON.parse(message.value!.toString());

    // Verify CloudEvent
    if (parsedValue.specversion !== '1.0' || !parsedValue.data) {
      throw new Error('Invalid CloudEvent format or missing data');
    }

    console.log('[Email Handler] Processing CloudEvent:', {
      type: parsedValue.type,
      source: parsedValue.source,
      id: parsedValue.id
    });

    notification = parsedValue.data as EmailNotification;
  } catch (parseError) {
    return createErrorResponse(
      'Failed to parse email notification message',
      'EMAIL_PARSE_ERROR',
      { rawValue: message.value?.toString()?.substring(0, 100) }
    );
  }

  console.log('[Email Handler] Processing email notification:', {
    messageId: notification.messageId,
    recipient: notification.recipient,
    templateName: notification.templateName,
    timestamp: notification.timestamp,
  });

  // Validate required notification fields
  if (!notification.recipient) {
    return createErrorResponse(
      'Recipient email is required',
      'EMAIL_VALIDATION_ERROR',
      { messageId: notification.messageId }
    );
  }

  if (!notification.subject) {
    return createErrorResponse(
      'Email subject is required',
      'EMAIL_VALIDATION_ERROR',
      { messageId: notification.messageId, recipient: notification.recipient }
    );
  }

  if (!notification.templateName) {
    return createErrorResponse(
      'Template name is required',
      'EMAIL_VALIDATION_ERROR',
      { messageId: notification.messageId, recipient: notification.recipient }
    );
  }

  // Validate template name exists in config
  if (!isValidEmailTemplateName(notification.templateName)) {
    const validTemplates = getValidEmailTemplateNames();
    return createErrorResponse(
      `Invalid email template name: '${notification.templateName}'. Valid templates are: ${validTemplates.join(', ')}`,
      'EMAIL_TEMPLATE_NOT_FOUND_ERROR',
      {
        messageId: notification.messageId,
        templateName: notification.templateName,
        validTemplates,
      }
    );
  }

  // Validate template variables
  const validation = validateEmailTemplateVariables(notification.templateName, notification.data || {});
  if (!validation.isValid) {
    const missingVars = validation.errors.filter((e) => e.error === 'missing').map((e) => e.variable);
    const typeErrors = validation.errors.filter(
      (e) => e.error === 'invalid_type' || e.error === 'invalid_format'
    );

    return createErrorResponse(
      `Email template '${notification.templateName}' validation failed: ${validation.errors.map((e) => e.message).join('; ')}`,
      'EMAIL_TEMPLATE_VALIDATION_ERROR',
      {
        messageId: notification.messageId,
        templateName: notification.templateName,
        validationErrors: validation.errors,
        missingVariables: missingVars,
        typeErrors: typeErrors.map((e) => ({
          variable: e.variable,
          expectedType: e.expectedType,
          actualType: e.actualType,
        })),
      }
    );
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
}
