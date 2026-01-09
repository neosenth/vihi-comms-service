/**
 * Communication Templates Configuration
 * Maps template names to their configurations for both Email and SMS
 *
 * Usage: When sending notifications via Kafka, use the template name in the message.
 * Example: templateName: 'NEOSENTH_OTP' (for both email and SMS OTPs)
 */

/**
 * Supported variable types for validation
 */
export type VariableType = 'string' | 'number' | 'boolean' | 'url';

/**
 * Template variable configuration
 */
export interface TemplateVariable {
  /** Variable name used in template */
  name: string;
  /** Expected type of the variable */
  type: VariableType;
  /** Whether this variable is required (no default value) */
  required: boolean;
  /** Default value if not required (for documentation) */
  defaultValue?: string | number | boolean;
  /** Description of the variable */
  description: string;
}

/**
 * Template configuration
 */
export interface TemplateConfig {
  /** Template name used in Kafka messages */
  name: string;
  /** Corresponding template file name (for email) or template ID (for SMS) */
  file: string;
  /** Description of when this template is used */
  description: string;
  /** Variables used in this template */
  variables: TemplateVariable[];
}

/**
 * Validation error details for a single variable
 */
export interface VariableValidationError {
  variable: string;
  error: 'missing' | 'invalid_type' | 'invalid_format';
  expectedType?: VariableType;
  actualType?: string;
  message: string;
}

// ============================================
// EMAIL TEMPLATES
// ============================================

/**
 * Email template mappings
 * Key: Template name (used in Kafka messages)
 * Value: Configuration including file name, description, and required variables
 */
export const emailTemplates: Record<string, TemplateConfig> = {
  NEOSENTH_OTP: {
    name: 'NEOSENTH_OTP',
    file: 'NEOSENTH_OTP.hbs',
    description: 'OTP verification email template - used for all OTP emails (verification, set email, password change)',
    variables: [
      {
        name: 'otp',
        type: 'string',
        required: true,
        description: 'The one-time password code to display',
      },
      {
        name: 'userName',
        type: 'string',
        required: false,
        description: 'User name for personalization (optional)',
      },
      {
        name: 'companyName',
        type: 'string',
        required: false,
        defaultValue: 'NEOSENTH',
        description: 'Company name to display in email',
      },
      {
        name: 'expiryMinutes',
        type: 'number',
        required: false,
        defaultValue: 10,
        description: 'OTP expiry time in minutes',
      },
    ],
  },
  NEOSENTH_WELCOME: {
    name: 'NEOSENTH_WELCOME',
    file: 'NEOSENTH_WELCOME.hbs',
    description: 'Welcome email for new users',
    variables: [
      {
        name: 'userName',
        type: 'string',
        required: true,
        description: 'User name for personalized greeting',
      },
      {
        name: 'companyName',
        type: 'string',
        required: false,
        defaultValue: 'NEOSENTH',
        description: 'Company name to display in email',
      },
      {
        name: 'verificationLink',
        type: 'url',
        required: false,
        description: 'Email verification link (optional)',
      },
    ],
  },
  NEOSENTH_PASSWORD_RESET: {
    name: 'NEOSENTH_PASSWORD_RESET',
    file: 'NEOSENTH_PASSWORD_RESET.hbs',
    description: 'Password reset email template',
    variables: [
      {
        name: 'userName',
        type: 'string',
        required: true,
        description: 'User name for personalized greeting',
      },
      {
        name: 'companyName',
        type: 'string',
        required: false,
        defaultValue: 'NEOSENTH',
        description: 'Company name to display in email',
      },
      {
        name: 'resetLink',
        type: 'url',
        required: false,
        description: 'Password reset link (optional, use either resetLink or otp)',
      },
      {
        name: 'otp',
        type: 'string',
        required: false,
        description: 'Password reset OTP code (optional, use either resetLink or otp)',
      },
      {
        name: 'expiryMinutes',
        type: 'number',
        required: false,
        defaultValue: 30,
        description: 'Reset link/OTP expiry time in minutes',
      },
    ],
  },
};

// ============================================
// SMS TEMPLATES
// ============================================

/**
 * SMS template mappings
 * Key: Template name (used in Kafka messages)
 * Value: Configuration including template ID (for 2Factor API), description, and required variables
 *
 * NOTE: SMS templates are registered on the 2Factor platform.
 * The 'file' field contains the 2Factor template name/ID.
 *
 * Template types:
 * - OTP templates (isOtp: true): Use 2Factor OTP API endpoint
 * - Transactional templates (isOtp: false): Use 2Factor Transactional SMS API
 */
export const smsTemplates: Record<string, TemplateConfig & { isOtp: boolean }> = {
  NEOSENTH_OTP: {
    name: 'NEOSENTH_OTP',
    file: 'NEOSENTH_OTP', // 2Factor OTP template name
    description: 'SMS OTP template - used for all SMS OTPs (verification, set phone, password change)',
    isOtp: true, // Uses 2Factor OTP endpoint
    variables: [
      {
        name: 'otp',
        type: 'string',
        required: true,
        description: 'The one-time password code to send',
      },
      {
        name: 'expiryMinutes',
        type: 'number',
        required: false,
        defaultValue: 10,
        description: 'OTP expiry time in minutes (for display in message)',
      },
    ],
  },
};

// ============================================
// EMAIL HELPER FUNCTIONS
// ============================================

/**
 * Get all valid email template names
 */
export const getValidEmailTemplateNames = (): string[] => {
  return Object.keys(emailTemplates);
};

/**
 * Check if an email template name is valid
 */
export const isValidEmailTemplateName = (templateName: string): boolean => {
  return templateName in emailTemplates;
};

/**
 * Get email template file name by template name
 */
export const getEmailTemplateFileName = (templateName: string): string | null => {
  const config = emailTemplates[templateName];
  return config ? config.file : null;
};

/**
 * Get email template configuration by name
 */
export const getEmailTemplateConfig = (templateName: string): TemplateConfig | null => {
  return emailTemplates[templateName] || null;
};

/**
 * Get required variables for an email template
 */
export const getEmailRequiredVariables = (templateName: string): string[] => {
  const config = emailTemplates[templateName];
  if (!config) return [];
  return config.variables.filter((v) => v.required).map((v) => v.name);
};

// ============================================
// SMS HELPER FUNCTIONS
// ============================================

/**
 * Get all valid SMS template names
 */
export const getValidSmsTemplateNames = (): string[] => {
  return Object.keys(smsTemplates);
};

/**
 * Check if an SMS template name is valid
 */
export const isValidSmsTemplateName = (templateName: string): boolean => {
  return templateName in smsTemplates;
};

/**
 * Get SMS template configuration by name
 */
export const getSmsTemplateConfig = (
  templateName: string
): (TemplateConfig & { isOtp: boolean }) | null => {
  return smsTemplates[templateName] || null;
};

/**
 * Get required variables for an SMS template
 */
export const getSmsRequiredVariables = (templateName: string): string[] => {
  const config = smsTemplates[templateName];
  if (!config) return [];
  return config.variables.filter((v) => v.required).map((v) => v.name);
};

/**
 * Check if an SMS template is an OTP template (uses OTP endpoint)
 */
export const isSmsOtpTemplate = (templateName: string): boolean => {
  const config = smsTemplates[templateName];
  return config?.isOtp ?? false;
};

// ============================================
// LEGACY/BACKWARD COMPATIBLE FUNCTIONS
// (For existing email-only code)
// ============================================

export const getValidTemplateNames = getValidEmailTemplateNames;
export const isValidTemplateName = isValidEmailTemplateName;
export const getTemplateFileName = getEmailTemplateFileName;
export const getTemplateConfig = getEmailTemplateConfig;
export const getRequiredVariables = getEmailRequiredVariables;

// ============================================
// VALIDATION FUNCTIONS
// ============================================

/**
 * URL validation regex pattern
 */
const URL_PATTERN = /^(https?:\/\/)?([\da-z.-]+)\.([a-z.]{2,6})([/\w .-]*)*\/?(\?[^#]*)?(#.*)?$/i;

/**
 * Validate a URL string
 */
const isValidUrl = (value: string): boolean => {
  try {
    new URL(value);
    return true;
  } catch {
    return URL_PATTERN.test(value);
  }
};

/**
 * Get the actual JavaScript type of a value
 */
const getActualType = (value: any): string => {
  if (value === null) return 'null';
  if (value === undefined) return 'undefined';
  if (Array.isArray(value)) return 'array';
  return typeof value;
};

/**
 * Check if a value matches the expected type
 */
const isValidType = (value: any, expectedType: VariableType): boolean => {
  const actualType = typeof value;

  switch (expectedType) {
    case 'string':
      return actualType === 'string';
    case 'number':
      return actualType === 'number' && !isNaN(value);
    case 'boolean':
      return actualType === 'boolean';
    case 'url':
      return actualType === 'string' && isValidUrl(value);
    default:
      return false;
  }
};

/**
 * Generic template variable validation
 */
const validateVariablesAgainstConfig = (
  config: TemplateConfig,
  data: Record<string, any>
): VariableValidationError[] => {
  const errors: VariableValidationError[] = [];

  for (const variable of config.variables) {
    const value = data[variable.name];
    const hasValue = value !== undefined && value !== null && value !== '';

    // Check if required variable is missing
    if (variable.required && !hasValue) {
      errors.push({
        variable: variable.name,
        error: 'missing',
        expectedType: variable.type,
        message: `Required variable '${variable.name}' is missing`,
      });
      continue;
    }

    // Skip type validation for optional variables that are not provided
    if (!hasValue) {
      continue;
    }

    // Validate type
    if (!isValidType(value, variable.type)) {
      const actualType = getActualType(value);

      if (variable.type === 'url') {
        errors.push({
          variable: variable.name,
          error: 'invalid_format',
          expectedType: variable.type,
          actualType,
          message: `Variable '${variable.name}' must be a valid URL, got: '${value}'`,
        });
      } else {
        errors.push({
          variable: variable.name,
          error: 'invalid_type',
          expectedType: variable.type,
          actualType,
          message: `Variable '${variable.name}' expected type '${variable.type}', got '${actualType}'`,
        });
      }
    }

    // Additional string validation - check for non-empty string if required
    if (variable.type === 'string' && variable.required && typeof value === 'string') {
      const trimmed = value.trim();
      if (trimmed.length === 0) {
        errors.push({
          variable: variable.name,
          error: 'missing',
          expectedType: variable.type,
          message: `Required variable '${variable.name}' cannot be an empty string`,
        });
      }
    }
  }

  return errors;
};

/**
 * Validate email template variables
 */
export const validateEmailTemplateVariables = (
  templateName: string,
  data: Record<string, any>
): { isValid: boolean; errors: VariableValidationError[] } => {
  const config = emailTemplates[templateName];
  if (!config) {
    return { isValid: false, errors: [] };
  }

  const errors = validateVariablesAgainstConfig(config, data);
  return {
    isValid: errors.length === 0,
    errors,
  };
};

/**
 * Validate SMS template variables
 */
export const validateSmsTemplateVariables = (
  templateName: string,
  data: Record<string, any>
): { isValid: boolean; errors: VariableValidationError[] } => {
  const config = smsTemplates[templateName];
  if (!config) {
    return { isValid: false, errors: [] };
  }

  const errors = validateVariablesAgainstConfig(config, data);
  return {
    isValid: errors.length === 0,
    errors,
  };
};

/**
 * Legacy function - validates email template variables
 * @deprecated Use validateEmailTemplateVariables instead
 */
export const validateTemplateVariables = validateEmailTemplateVariables;
