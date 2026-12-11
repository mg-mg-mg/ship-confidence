import { z } from 'zod';

/**
 * Runtime configuration for the Atlassian adapters.
 *
 * Forge has no portable "site URL" in the function context, and Bitbucket calls
 * need the workspace and repository the app is installed for, so both come from
 * Forge variables (`forge variables set`). Parsing them with Zod keeps a missing
 * or malformed variable from surfacing as an obscure 404 later.
 */
const EnvSchema = z.object({
  SHIP_CONFIDENCE_SITE_URL: z.url().default('https://example.atlassian.net'),
  SHIP_CONFIDENCE_PROJECT_KEY: z
    .string()
    .regex(/^[A-Z][A-Z0-9_]{1,9}$/)
    .default('KAN'),
});

export interface AppConfig {
  readonly siteUrl: string;
  /** Project used by the macro and the issue panel when no version is configured. */
  readonly projectKey: string;
}

export function loadConfig(env: Readonly<Record<string, string | undefined>> = process.env): AppConfig {
  const parsed = EnvSchema.safeParse({
    SHIP_CONFIDENCE_SITE_URL: env['SHIP_CONFIDENCE_SITE_URL'],
    SHIP_CONFIDENCE_PROJECT_KEY: env['SHIP_CONFIDENCE_PROJECT_KEY'],
  });
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    throw new Error(`Invalid Forge configuration: ${issue === undefined ? 'unknown' : issue.message}`);
  }
  return {
    siteUrl: parsed.data.SHIP_CONFIDENCE_SITE_URL,
    projectKey: parsed.data.SHIP_CONFIDENCE_PROJECT_KEY,
  };
}
