import api, { route } from '@forge/api';
import { z } from 'zod';
import type { IssueSignal, Priority, StatusCategory, VersionSignal } from '../domain/risk';
import { GatewayError } from '../domain/errors';
import { parseJsonResponse, type HttpResponseLike } from './http';

const MAX_PAGES = 2;
const PAGE_SIZE = 100;
const RELEASE_ISSUE_FIELDS = 'summary,status,priority,issuetype,components,labels,assignee,duedate,updated,created';

const JiraVersionSchema = z.object({
  id: z.string(),
  name: z.string(),
  released: z.boolean().nullish(),
  startDate: z.string().nullish(),
  releaseDate: z.string().nullish(),
  self: z.url().nullish(),
});

const JiraVersionsSchema = z.array(JiraVersionSchema);

const JiraIssueSchema = z.object({
  key: z.string(),
  self: z.url().nullish(),
  fields: z.object({
    summary: z.string(),
    status: z.object({
      name: z.string(),
      statusCategory: z.object({ key: z.string() }),
    }),
    priority: z.object({ name: z.string() }).nullish(),
    issuetype: z.object({ name: z.string() }),
    components: z.array(z.object({ name: z.string() })).nullish(),
    labels: z.array(z.string()).nullish(),
    assignee: z.object({ accountId: z.string().nullish() }).nullish(),
    duedate: z.string().nullish(),
    updated: z.string().nullish(),
    created: z.string().nullish(),
  }),
});

const JiraSearchSchema = z.object({
  issues: z.array(JiraIssueSchema),
  nextPageToken: z.string().nullish(),
});

const PrioritySchema = z.enum(['highest', 'high', 'medium', 'low', 'lowest']);

export interface VersionIssueQuery {
  readonly projectKey: string;
  readonly versionName: string;
}

export interface ReleaseSnapshot {
  readonly version: VersionSignal & { readonly id: string };
  readonly issues: readonly IssueSignal[];
  /** True when the issue list was cut off by pagination. */
  readonly truncated: boolean;
}

export interface JiraGateway {
  loadRelease(query: VersionIssueQuery): Promise<ReleaseSnapshot>;
  /** Name of the next unreleased version for a project, or null when there is none. */
  findUnreleasedVersion(projectKey: string): Promise<string | null>;
}

function toPriority(name: string | null | undefined): Priority {
  if (name === null || name === undefined) {
    return 'none';
  }
  const parsed = PrioritySchema.safeParse(name.toLowerCase());
  return parsed.success ? parsed.data : 'none';
}

function toStatusCategory(key: string): StatusCategory {
  if (key === 'done') {
    return 'done';
  }
  if (key === 'indeterminate') {
    return 'in-progress';
  }
  return 'todo';
}

function baseUrlFrom(self: string | null | undefined, fallback: string): string {
  if (self === null || self === undefined) {
    return fallback;
  }
  const index = self.indexOf('/rest/');
  return index === -1 ? fallback : self.slice(0, index);
}

interface CollectedIssue {
  readonly signal: IssueSignal;
  readonly createdAt: string | null;
}

export function createJiraGateway(siteBaseUrl: string): JiraGateway {
  return {
    async findUnreleasedVersion(projectKey: string): Promise<string | null> {
      const response = await api.asUser().requestJira(route`/rest/api/3/project/${projectKey}/versions`, {
        headers: { Accept: 'application/json' },
      });
      const versions = await parseJsonResponse('Jira project versions', response, JiraVersionsSchema);
      const candidate = versions.find((version) => version.released !== true);
      return candidate === undefined ? null : candidate.name;
    },

    async loadRelease(query: VersionIssueQuery): Promise<ReleaseSnapshot> {
      const versionsResponse = await api.asUser().requestJira(route`/rest/api/3/project/${query.projectKey}/versions`, {
        headers: { Accept: 'application/json' },
      });
      const versions: z.output<typeof JiraVersionsSchema> = await parseJsonResponse(
        'Jira project versions',
        versionsResponse,
        JiraVersionsSchema,
      );
      const wanted = versions.find((version) => version.name.toLowerCase() === query.versionName.toLowerCase());
      if (wanted === undefined) {
        throw new GatewayError(
          'not-found',
          `Jira project ${query.projectKey} has no version named "${query.versionName}"`,
          false,
        );
      }

      const jql = `project = "${query.projectKey}" AND fixVersion = "${query.versionName}" ORDER BY priority ASC, created ASC`;
      const collected: CollectedIssue[] = [];
      let truncated = false;
      let token: string | null = null;

      for (let page = 0; page < MAX_PAGES; page += 1) {
        const response: HttpResponseLike =
          token === null
            ? await api.asUser().requestJira(
                route`/rest/api/3/search/jql?jql=${jql}&maxResults=${PAGE_SIZE}&fields=${RELEASE_ISSUE_FIELDS}`,
                { headers: { Accept: 'application/json' } },
              )
            : await api.asUser().requestJira(
                route`/rest/api/3/search/jql?jql=${jql}&maxResults=${PAGE_SIZE}&fields=${RELEASE_ISSUE_FIELDS}&nextPageToken=${token}`,
                { headers: { Accept: 'application/json' } },
              );

        const pageResult: z.output<typeof JiraSearchSchema> = await parseJsonResponse(
          'Jira issue search',
          response,
          JiraSearchSchema,
        );
        for (const issue of pageResult.issues) {
          const fields = issue.fields;
          const labels = fields.labels ?? [];
          const priorityName = fields.priority?.name;
          const base = baseUrlFrom(issue.self, siteBaseUrl);
          collected.push({
            signal: {
              key: issue.key,
              summary: fields.summary,
              status: fields.status.name,
              statusCategory: toStatusCategory(fields.status.statusCategory.key),
              priority: toPriority(priorityName),
              issueType: fields.issuetype.name,
              isBlocker:
                labels.some((label) => label.toLowerCase() === 'release-blocker') ||
                toPriority(priorityName) === 'highest',
              assigneeId: fields.assignee?.accountId ?? null,
              dueDate: fields.duedate ?? null,
              updatedAt: fields.updated ?? new Date(0).toISOString(),
              url: `${base}/browse/${issue.key}`,
              components: fields.components?.map((component) => component.name) ?? [],
              labels,
            },
            createdAt: fields.created ?? null,
          });
        }

        const next: string | null = pageResult.nextPageToken ?? null;
        if (next === null || pageResult.issues.length < PAGE_SIZE) {
          break;
        }
        token = next;
        truncated = page + 1 === MAX_PAGES;
      }

      const startDate = wanted.startDate ?? null;
      const baselineIssueCount =
        startDate === null
          ? null
          : collected.filter((item) => item.createdAt !== null && Date.parse(item.createdAt) < Date.parse(startDate))
              .length;

      return {
        version: {
          id: wanted.id,
          released: wanted.released ?? false,
          startDate,
          releaseDate: wanted.releaseDate ?? null,
          baselineIssueCount,
        },
        issues: collected.map((item) => item.signal),
        truncated,
      };
    },
  };
}
