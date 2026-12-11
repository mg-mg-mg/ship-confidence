import api, { route } from '@forge/api';
import { z } from 'zod';
import type { CommitSignal, OwnershipSignals } from '../domain/ownership';
import { jiraIssueUrl } from './atlassian-links';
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
        assignee: z.object({ accountId: z.string().nullish(), displayName: z.string().nullish() }).nullish(),
        reporter: z.object({ accountId: z.string().nullish(), displayName: z.string().nullish() }).nullish(),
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

export function createJiraOwnershipGateway(siteBaseUrl: string): JiraOwnershipGateway {
  return {
    async loadSignals(area: string): Promise<OwnershipSignals> {
      const term = escapeJql(area);
      const jql = `text ~ "${term}" OR component = "${term}" OR labels = "${term}" ORDER BY updated DESC`;
      const response: HttpResponseLike = await api.asUser().requestJira(
        route`/rest/api/3/search/jql?jql=${jql}&maxResults=${MAX_ISSUES}&fields=summary,updated,assignee,reporter`,
        { headers: { Accept: 'application/json' } },
      );
      const payload: z.output<typeof SearchSchema> = await parseJsonResponse('Jira ownership search', response, SearchSchema);

      const commits: CommitSignal[] = [];
      for (const issue of payload.issues) {
        const person = issue.fields.assignee ?? issue.fields.reporter;
        const name = person?.displayName;
        const updated = Date.parse(issue.fields.updated ?? '');
        if (name === null || name === undefined || !Number.isFinite(updated)) {
          continue;
        }
        commits.push({
          kind: 'jira-issue',
          hash: issue.key,
          authorName: name,
          authorAccountId: person?.accountId ?? null,
          date: new Date(updated).toISOString(),
          message: `${issue.key} ${issue.fields.summary}`,
          paths: [area],
          url: jiraIssueUrl(issue.key, issue.self, siteBaseUrl),
        });
      }
      return { commits, pullRequests: [] };
    },
  };
}
