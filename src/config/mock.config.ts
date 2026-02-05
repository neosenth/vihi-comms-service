/**
 * Mock mode configuration
 * When MOCK=true, emails and SMS are not sent; requests are logged to console instead.
 */
export function isMockMode(): boolean {
  return process.env.MOCK === 'true';
}
