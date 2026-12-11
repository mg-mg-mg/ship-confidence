import { z } from 'zod';
import { ProjectKeySchema, SiteUrlSchema } from './shared/contracts';

const PLACEHOLDER_SITE_URL = 'https://example.atlassian.net';
const PLACEHOLDER_HOSTNAME = new URL(PLACEHOLDER_SITE_URL).hostname;

const EnvSchema = z.object({
  SHIP_CONFIDENCE_SITE_URL: SiteUrlSchema.optional(),
  SHIP_CONFIDENCE_PROJECT_KEY: ProjectKeySchema.default('KAN'),
});

export interface AppConfig {
  readonly siteUrl: string;
  /** Project used when the macro has no project configured. */
  readonly projectKey: string;
}

export function loadConfig(
  env: Readonly<Record<string, string | undefined>> = process.env,
  contextSiteUrl?: string,
): AppConfig {
  const parsed = EnvSchema.safeParse({
    SHIP_CONFIDENCE_SITE_URL: env['SHIP_CONFIDENCE_SITE_URL'],
    SHIP_CONFIDENCE_PROJECT_KEY: env['SHIP_CONFIDENCE_PROJECT_KEY'],
  });
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    throw new Error(`Invalid Forge configuration: ${issue === undefined ? 'unknown' : issue.message}`);
  }
  // A configured site overrides Forge context. The placeholder is the last resort.
  const siteUrl = [parsed.data.SHIP_CONFIDENCE_SITE_URL, SiteUrlSchema.safeParse(contextSiteUrl).data].find(
    (url) => url !== undefined && new URL(url).hostname.replace(/\.$/u, '') !== PLACEHOLDER_HOSTNAME,
  ) ?? PLACEHOLDER_SITE_URL;
  return {
    siteUrl,
    projectKey: parsed.data.SHIP_CONFIDENCE_PROJECT_KEY,
  };
}
