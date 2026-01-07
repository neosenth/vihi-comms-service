import * as fs from 'fs';
import * as path from 'path';
import Handlebars from 'handlebars';

/**
 * Template Service
 * Handles loading and compiling Handlebars email templates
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
   */
  private loadTemplates(): void {
    try {
      // Map template names to their file names
      const templateFiles: Record<string, string> = {
        'otp': 'otp.hbs',
        'welcome': 'welcome.hbs',
        'password_reset': 'password_reset.hbs',
        'verification': 'otp.hbs', // Reuse OTP template
      };

      for (const [templateName, fileName] of Object.entries(templateFiles)) {
        const templatePath = path.join(this.templatesDir, fileName);

        if (fs.existsSync(templatePath)) {
          const templateSource = fs.readFileSync(templatePath, 'utf-8');
          const compiledTemplate = Handlebars.compile(templateSource);
          this.templates.set(templateName, compiledTemplate);
          console.log(`[Template Service] Loaded template: ${templateName}`);
        } else {
          console.warn(`[Template Service] Template file not found: ${templatePath}`);
        }
      }

      console.log(`[Template Service] Loaded ${this.templates.size} templates`);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      console.error('[Template Service] Error loading templates:', errorMessage);
      throw error;
    }
  }

  /**
   * Render a template with the provided data
   * @param templateName - The template name (e.g., 'otp', 'welcome', 'NEOSENTH_EMAIL_OTP')
   * @param data - Template data
   */
  public render(templateName: string, data: Record<string, any>): string {
    // Normalize template name (lowercase, handle custom names)
    const normalizedName = this.normalizeTemplateName(templateName);
    const template = this.templates.get(normalizedName);

    if (!template) {
      // Fall back to OTP template if template not found
      console.warn(`[Template Service] Template '${templateName}' not found, using 'otp' fallback`);
      const fallbackTemplate = this.templates.get('otp');
      if (!fallbackTemplate) {
        throw new Error(`Template not found: ${templateName}`);
      }
      return this.renderWithDefaults(fallbackTemplate, data);
    }

    return this.renderWithDefaults(template, data);
  }

  /**
   * Normalize template name to match loaded templates
   */
  private normalizeTemplateName(templateName: string): string {
    const lowerName = templateName.toLowerCase();
    
    // Map custom template names to internal templates
    if (lowerName.includes('otp') || lowerName.includes('verification')) {
      return 'otp';
    }
    if (lowerName.includes('welcome')) {
      return 'welcome';
    }
    if (lowerName.includes('password') || lowerName.includes('reset')) {
      return 'password_reset';
    }
    
    return lowerName;
  }

  /**
   * Render template with default values
   */
  private renderWithDefaults(template: HandlebarsTemplateDelegate, data: Record<string, any>): string {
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
   * Reload all templates (useful for development)
   */
  public reloadTemplates(): void {
    this.templates.clear();
    this.loadTemplates();
  }
}

// Export singleton instance
export const templateService = new TemplateService();
