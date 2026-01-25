import { KafkaMessage } from 'kafkajs';
import { SmsNotification, ServiceResponse } from '../types';
import { smsService } from '../services/sms.service';
import {
  isValidSmsTemplateName,
  getValidSmsTemplateNames,
  validateSmsTemplateVariables,
} from '../config/templates.config';

/**
 * Create error response and log it
 */
function createErrorResponse(
  errorMessage: string,
  errorType: string,
  details?: Record<string, any>
): ServiceResponse {
  console.error(`[SMS Handler] ${errorType}:`, {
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
 * SMS Handler
 * Processes SMS notification messages from Kafka
 * Logs errors and returns error responses instead of throwing to allow continued message processing
 */
export async function handleSmsMessage(message: KafkaMessage): Promise<ServiceResponse> {
  let notification: SmsNotification;

  // Parse message
  try {
    const parsedValue = JSON.parse(message.value!.toString());

    // Verify CloudEvent
    if (parsedValue.specversion !== '1.0' || !parsedValue.data) {
      throw new Error('Invalid CloudEvent format or missing data');
    }

    console.log('[SMS Handler] Processing CloudEvent:', {
      type: parsedValue.type,
      source: parsedValue.source,
      id: parsedValue.id
    });

    notification = parsedValue.data as SmsNotification;
  } catch (parseError) {
    return createErrorResponse(
      'Failed to parse SMS notification message',
      'SMS_PARSE_ERROR',
      { rawValue: message.value?.toString()?.substring(0, 100) }
    );
  }

  console.log('[SMS Handler] Processing notification:', {
    messageId: notification.messageId,
    type: notification.type,
    recipient: notification.recipient,
    templateName: notification.templateName,
    timestamp: notification.timestamp,
  });

  // Validate required notification fields
  if (!notification.recipient) {
    return createErrorResponse(
      'Phone number is required',
      'SMS_VALIDATION_ERROR',
      { messageId: notification.messageId }
    );
  }

  if (!notification.templateName) {
    return createErrorResponse(
      'SMS templateName is required',
      'SMS_VALIDATION_ERROR',
      { messageId: notification.messageId, recipient: notification.recipient }
    );
  }

  // Validate template name exists in config
  if (!isValidSmsTemplateName(notification.templateName)) {
    const validTemplates = getValidSmsTemplateNames();
    return createErrorResponse(
      `Invalid SMS template name: '${notification.templateName}'. Valid templates are: ${validTemplates.join(', ')}`,
      'SMS_TEMPLATE_NOT_FOUND_ERROR',
      {
        messageId: notification.messageId,
        templateName: notification.templateName,
        validTemplates,
      }
    );
  }

  // Validate template variables
  const validation = validateSmsTemplateVariables(notification.templateName, notification.data || {});
  if (!validation.isValid) {
    const missingVars = validation.errors.filter((e) => e.error === 'missing').map((e) => e.variable);
    const typeErrors = validation.errors.filter(
      (e) => e.error === 'invalid_type' || e.error === 'invalid_format'
    );

    return createErrorResponse(
      `SMS template '${notification.templateName}' validation failed: ${validation.errors.map((e) => e.message).join('; ')}`,
      'SMS_TEMPLATE_VALIDATION_ERROR',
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

  // Send SMS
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
}
