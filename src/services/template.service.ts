import * as fs from 'fs';
import * as path from 'path';
import Handlebars from 'handlebars';
import {
  emailTemplates,
  getTemplateFileName,
  getTemplateConfig,
  isValidTemplateName,
  getValidTemplateNames,
  getRequiredVariables,
  validateTemplateVariables,
  VariableValidationError,
} from '../config/templates.config';

/**
 * Template validation error
 */
export class TemplateValidationError extends Error {
  public readonly templateName: string;
  public readonly validationErrors: VariableValidationError[];

  constructor(templateName: string, validationErrors: VariableValidationError[]) {
    const errorSummary = validationErrors.map((e) => e.message).join('; ');
    const message = `Template '${templateName}' validation failed: ${errorSummary}`;
    super(message);
    this.name = 'TemplateValidationError';
    this.templateName = templateName;
    this.validationErrors = validationErrors;
  }

  /**
   * Get missing variables (convenience method)
   */
  get missingVariables(): string[] {
    return this.validationErrors.filter((e) => e.error === 'missing').map((e) => e.variable);
  }

  /**
   * Get type errors (convenience method)
   */
  get typeErrors(): VariableValidationError[] {
    return this.validationErrors.filter((e) => e.error === 'invalid_type' || e.error === 'invalid_format');
  }
}

/**
 * Template not found error
 */
export class TemplateNotFoundError extends Error {
  public readonly templateName: string;
  public readonly validTemplates: string[];

  constructor(templateName: string) {
    const validTemplates = getValidTemplateNames();
    const message = `Invalid template name: '${templateName}'. Valid templates are: ${validTemplates.join(', ')}`;
    super(message);
    this.name = 'TemplateNotFoundError';
    this.templateName = templateName;
    this.validTemplates = validTemplates;
  }
}

/**
 * Template Service
 * Handles loading and compiling Handlebars email templates
 * Uses template configuration from templates.config.ts
 */
export class TemplateService {
  private templates: Map<string, HandlebarsTemplateDelegate>;
  private templatesDir: string;

  constructor() {
    this.templates = new Map();
    this.templatesDir = path.join(__dirname, '../templates/email');
    this.loadTemplates();
  }

  /**
   * Load all email templates from the templates directory
   * Uses template mappings from config file
   */
  private loadTemplates(): void {
    try {
      console.log('[Template Service] Loading templates from config...');

      for (const [templateName, config] of Object.entries(emailTemplates)) {
        const templatePath = path.join(this.templatesDir, config.file);

        if (fs.existsSync(templatePath)) {
          const templateSource = fs.readFileSync(templatePath, 'utf-8');
          const compiledTemplate = Handlebars.compile(templateSource);
          this.templates.set(templateName, compiledTemplate);

          const requiredVars = getRequiredVariables(templateName);
          const varInfo = config.variables
            .map((v) => `${v.name}:${v.type}${v.required ? '*' : ''}`)
            .join(', ');
          console.log(`[Template Service] Loaded template: ${templateName} (${config.file})`);
          console.log(`[Template Service]   Variables: [${varInfo}] (* = required)`);
        } else {
          console.warn(`[Template Service] Template file not found: ${templatePath}`);
        }
      }

      console.log(`[Template Service] Loaded ${this.templates.size} templates`);
      console.log(`[Template Service] Available templates: ${getValidTemplateNames().join(', ')}`);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      console.error('[Template Service] Error loading templates:', errorMessage);
      throw error;
    }
  }

  /**
   * Validate template data before rendering
   * @param templateName - The template name from config
   * @param data - Template data to validate
   * @throws TemplateNotFoundError if template name is invalid
   * @throws TemplateValidationError if required variables are missing or have wrong types
   */
  public validateData(templateName: string, data: Record<string, any>): void {
    // Validate template name exists in config
    if (!isValidTemplateName(templateName)) {
      throw new TemplateNotFoundError(templateName);
    }

    // Validate required variables and types
    const validation = validateTemplateVariables(templateName, data);
    if (!validation.isValid) {
      throw new TemplateValidationError(templateName, validation.errors);
    }
  }

  /**
   * Render a template with the provided data
   * @param templateName - The template name from config (e.g., 'NEOSENTH_OTP')
   * @param data - Template data
   * @throws TemplateNotFoundError if template name is invalid
   * @throws TemplateValidationError if required variables are missing or have wrong types
   */
  public render(templateName: string, data: Record<string, any>): string {
    // Validate template name and data
    this.validateData(templateName, data);

    const template = this.templates.get(templateName);

    if (!template) {
      const fileName = getTemplateFileName(templateName);
      throw new Error(
        `Template '${templateName}' is configured but file '${fileName}' could not be loaded`
      );
    }

    return this.renderWithDefaults(template, data);
  }

  /**
   * Render template with default values
   */
  private renderWithDefaults(
    template: HandlebarsTemplateDelegate,
    data: Record<string, any>
  ): string {
    try {
      // Add default values
      const templateData = {
        companyName: 'NEOSENTH',
        expiryMinutes: 10,
        ...data,
      };

      return template(templateData);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      console.error('[Template Service] Error rendering template:', errorMessage);
      throw error;
    }
  }

  /**
   * Check if a template name is valid
   */
  public isValidTemplate(templateName: string): boolean {
    return isValidTemplateName(templateName);
  }

  /**
   * Get list of all available template names
   */
  public getAvailableTemplates(): string[] {
    return getValidTemplateNames();
  }

  /**
   * Get required variables for a template
   */
  public getRequiredVariables(templateName: string): string[] {
    return getRequiredVariables(templateName);
  }

  /**
   * Get template configuration
   */
  public getTemplateConfig(templateName: string) {
    return getTemplateConfig(templateName);
  }

  /**
   * Reload all templates (useful for development)
   */
  public reloadTemplates(): void {
    this.templates.clear();
    this.loadTemplates();
  }
}

// Export singleton instance
export const templateService = new TemplateService();

// Re-export types for external use
export { VariableValidationError };
