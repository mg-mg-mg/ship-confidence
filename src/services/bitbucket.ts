import { requestBitbucket, route } from '@forge/api';
import { z } from 'zod';
import type { CommitSignal, OwnershipSignals, PullRequestSignal } from '../domain/ownership';
import { GatewayError } from '../domain/errors';
import { parseJsonResponse } from './http';

const CommitAuthorSchema = z.object({
  raw: z.string().nullish(),
  user: z
    .object({
      account_id: z.string().nullish(),
      display_name: z.string().nullish(),
    })
    .nullish(),
});

const CommitListSchema = z.object({
  values: z.array(
    z.object({
      hash: z.string(),
      message: z.string().nullish(),
      date: z.string(),
      author: CommitAuthorSchema.nullish(),
      links: z.object({ html: z.object({ href: z.url() }).nullish() }).nullish(),
    }),
  ),
});

const PullRequestListSchema = z.object({
  values: z.array(
    z.object({
      id: z.number(),
      title: z.string(),
      updated_on: z.string(),
      author: z
        .object({
          display_name: z.string().nullish(),
          uuid: z.string().nullish(),
        })
        .nullish(),
      links: z.object({ html: z.object({ href: z.url() }).nullish() }).nullish(),
    }),
  ),
});

const DiffStatSchema = z.object({
  values: z.array(
    z.object({
      new: z.object({ path: z.string().nullish() }).nullish(),
      old: z.object({ path: z.string().nullish() }).nullish(),
    }),
  ),
});

export interface BitbucketConfig {
  readonly workspace: string;
  readonly repositorySlug: string;
}

export interface BitbucketGateway {
  loadSignals(area: string): Promise<OwnershipSignals>;
}

const COMMIT_LIMIT = 50;
const PR_LIMIT = 20;
const DIFFSTAT_LOOKUPS = 8;

type CommitAuthor = z.output<typeof CommitAuthorSchema>;

function displayName(author: CommitAuthor | null | undefined): string | null {
  if (author === null || author === undefined) {
    return null;
  }
  const name = author.user?.display_name ?? author.raw;
  return name === null || name === undefined || name.length === 0 ? null : name;
}

export function createBitbucketGateway(config: BitbucketConfig): BitbucketGateway {
  const repoPath = `/2.0/repositories/${encodeURIComponent(config.workspace)}/${encodeURIComponent(config.repositorySlug)}`;

  return {
    async loadSignals(area: string): Promise<OwnershipSignals> {
      if (config.workspace.length === 0 || config.repositorySlug.length === 0) {
        throw new GatewayError(
          'invalid-input',
          'Bitbucket workspace and repository slug are not configured (set BITBUCKET_WORKSPACE and BITBUCKET_REPO_SLUG)',
          false,
        );
      }

      const commitsResponse = await requestBitbucket(
        route`${repoPath}/commits?path=${area}&pagelen=${COMMIT_LIMIT}&fields=values.hash,values.message,values.date,values.author.raw,values.author.user.account_id,values.author.user.display_name,values.links.html.href`,
        { headers: { Accept: 'application/json' } },
      );
      const commitPayload: z.output<typeof CommitListSchema> = await parseJsonResponse(
        'Bitbucket commits',
        commitsResponse,
        CommitListSchema,
      );

      const commits: CommitSignal[] = [];
      for (const commit of commitPayload.values) {
        const name = displayName(commit.author);
        const url = commit.links?.html?.href;
        if (name === null || url === undefined) {
          continue;
        }
        commits.push({
          hash: commit.hash,
          authorName: name,
          authorAccountId: commit.author?.user?.account_id ?? null,
          date: commit.date,
          message: commit.message ?? '',
          paths: [area],
          url,
        });
      }

      const pullRequestsResponse = await requestBitbucket(
        route`${repoPath}/pullrequests?state=MERGED&pagelen=${PR_LIMIT}&fields=values.id,values.title,values.updated_on,values.author.display_name,values.author.uuid,values.links.html.href`,
        { headers: { Accept: 'application/json' } },
      );
      const pullRequestPayload: z.output<typeof PullRequestListSchema> = await parseJsonResponse(
        'Bitbucket pull requests',
        pullRequestsResponse,
        PullRequestListSchema,
      );

      const pullRequests: PullRequestSignal[] = [];
      for (const pullRequest of pullRequestPayload.values.slice(0, DIFFSTAT_LOOKUPS)) {
        const diffStatResponse = await requestBitbucket(
          route`${repoPath}/pullrequests/${pullRequest.id}/diffstat?pagelen=100&fields=values.new.path,values.old.path`,
          { headers: { Accept: 'application/json' } },
        );
        const diffStat: z.output<typeof DiffStatSchema> = await parseJsonResponse(
          'Bitbucket pull request diffstat',
          diffStatResponse,
          DiffStatSchema,
        );
        const paths = diffStat.values
          .flatMap((entry) => [entry.new?.path ?? null, entry.old?.path ?? null])
          .filter((path): path is string => path !== null);
        const name = pullRequest.author?.display_name ?? null;
        const url = pullRequest.links?.html?.href;
        if (name === null || url === undefined) {
          continue;
        }
        pullRequests.push({
          id: String(pullRequest.id),
          title: pullRequest.title,
          authorName: name,
          authorAccountId: pullRequest.author?.uuid ?? null,
          updatedOn: pullRequest.updated_on,
          paths,
          url,
        });
      }

      return { commits, pullRequests };
    },
  };
}
