import api, { route } from '@forge/api';
import { z } from 'zod';
import type { CommitSignal, OwnershipSignals } from '../domain/ownership';
import { parseJsonResponse, type HttpResponseLike } from './http';

/**
 * Ownership from Jira work history.
 *
 * A Forge app may not combine Bitbucket workspace scopes with Jira/Confluence
 * site scopes (Atlassian rejects the manifest), so "who owns this area" is
 * answered from the people who actually work the area in Jira: assignees and
 * reporters of issues that mention it, weighted by recency in `rankOwners`.
 */
const SearchSchema = z.object({
  issues: z.array(
    z.object({
      key: z.string(),
      self: z.url().nullish(),
      fields: z.object({
        summary: z.string(),
        updated: z.string().nullish(),
        status: z.object({ name: z.string() }).nullish(),
        assignee: z.object({ accountId: z.string().nullish(), displayName: z.string().nullish() }).nullish(),
        reporter: z.object({ accountId: z.string().nullish(), displayName: z.string().nullish() }).nullish(),
        components: z.array(z.object({ name: z.string() })).nullish(),
        labels: z.array(z.string()).nullish(),
      }),
    }),
  ),
});

export interface JiraOwnershipGateway {
  loadSignals(area: string): Promise<OwnershipSignals>;
}

const MAX_ISSUES = 50;

function escapeJql(value: string): string {
  return value.replace(/["\\]/gu, ' ');
}

function baseUrlFrom(self: string | null | undefined, fallback: string): string {
  if (self === null || self === undefined) {
    return fallback;
  }
  const index = self.indexOf('/rest/');
  return index === -1 ? fallback : self.slice(0, index);
}

export function createJiraOwnershipGateway(siteBaseUrl: string): JiraOwnershipGateway {
  return {
    async loadSignals(area: string): Promise<OwnershipSignals> {
      const term = escapeJql(area);
      const jql = `text ~ "${term}" OR component = "${term}" OR labels = "${term}" ORDER BY updated DESC`;
      const response: HttpResponseLike = await api.asUser().requestJira(
        route`/rest/api/3/search/jql?jql=${jql}&maxResults=${MAX_ISSUES}&fields=summary,updated,status,assignee,reporter,components,labels`,
        { headers: { Accept: 'application/json' } },
      );
      const payload: z.output<typeof SearchSchema> = await parseJsonResponse('Jira ownership search', response, SearchSchema);

      const commits: CommitSignal[] = [];
      for (const issue of payload.issues) {
        const person = issue.fields.assignee ?? issue.fields.reporter;
        const name = person?.displayName;
        const updated = issue.fields.updated;
        if (name === null || name === undefined || updated === null || updated === undefined) {
          continue;
        }
        const base = baseUrlFrom(issue.self, siteBaseUrl);
        const component = issue.fields.components?.[0]?.name;
        commits.push({
          hash: issue.key,
          authorName: name,
          authorAccountId: person?.accountId ?? null,
          date: updated,
          message: `${issue.key} ${issue.fields.summary}`,
          paths: [component ?? area],
          url: `${base}/browse/${issue.key}`,
        });
      }
      return { commits, pullRequests: [] };
    },
  };
}
