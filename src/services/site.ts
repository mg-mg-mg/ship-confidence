import api, { route } from '@forge/api';
import { z } from 'zod';
import { SiteUrlSchema } from '../shared/contracts';

const ServerInfoSchema = z.object({ baseUrl: SiteUrlSchema.nullish() });

/**
 * Site URL of the invocation, read from Jira when the payload carries none.
 *
 * Resolver requests and in-product action calls include `context.siteUrl` or the
 * URL of the current issue/page. A Rovo agent or MCP client call has no such
 * context, so evidence links would otherwise fall back to the placeholder site.
 * Jira's `/serverInfo` returns the site's own base URL for the invoking user.
 */
export async function currentSiteUrl(): Promise<string | undefined> {
  try {
    const response = await api.asUser().requestJira(route`/rest/api/3/serverInfo`, {
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) {
      return undefined;
    }
    const parsed = ServerInfoSchema.safeParse(await response.json());
    return parsed.success ? (parsed.data.baseUrl ?? undefined) : undefined;
  } catch {
    return undefined;
  }
}
