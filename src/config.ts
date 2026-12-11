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
  BITBUCKET_WORKSPACE: z.string().default(''),
  BITBUCKET_REPO_SLUG: z.string().default(''),
});

export interface AppConfig {
  readonly siteUrl: string;
  readonly bitbucketWorkspace: string;
  readonly bitbucketRepoSlug: string;
}

export function loadConfig(env: Readonly<Record<string, string | undefined>>): AppConfig {
  const parsed = EnvSchema.safeParse({
    SHIP_CONFIDENCE_SITE_URL: env['SHIP_CONFIDENCE_SITE_URL'],
    BITBUCKET_WORKSPACE: env['BITBUCKET_WORKSPACE'],
    BITBUCKET_REPO_SLUG: env['BITBUCKET_REPO_SLUG'],
  });
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    throw new Error(`Invalid Forge configuration: ${issue === undefined ? 'unknown' : issue.message}`);
  }
  return {
    siteUrl: parsed.data.SHIP_CONFIDENCE_SITE_URL,
    bitbucketWorkspace: parsed.data.BITBUCKET_WORKSPACE,
    bitbucketRepoSlug: parsed.data.BITBUCKET_REPO_SLUG,
  };
}
