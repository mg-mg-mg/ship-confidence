import {
  FindOwnerInputSchema,
  OwnershipResultSchema,
  type OwnershipResult,
} from '../shared/contracts';
import { rankOwners } from '../domain/ownership';
import { toToolError } from '../domain/errors';
import type { BitbucketGateway } from '../services/bitbucket';
import { parseOrError } from './validation';

export interface FindOwnerDeps {
  readonly bitbucketFor: (repositorySlug?: string) => BitbucketGateway;
  readonly now: () => Date;
  readonly defaultRepository: string;
}

/**
 * `find-owner` — recommends who to ask about an area from Bitbucket history,
 * and returns the commits and pull requests that justify the recommendation.
 */
export async function findOwner(rawInput: unknown, deps: FindOwnerDeps): Promise<OwnershipResult> {
  const parsed = parseOrError(FindOwnerInputSchema, rawInput);
  if (!parsed.ok) {
    return { status: 'error', error: parsed.error };
  }
  const input = parsed.value;

  try {
    const repository = input.repository ?? deps.defaultRepository;
    const gateway = deps.bitbucketFor(input.repository);
    const signals = await gateway.loadSignals(input.area);
    const now = deps.now().toISOString();
    const drafts = rankOwners(signals, { area: input.area, now, maxCandidates: input.maxCandidates });

    const commitByHash = new Map(signals.commits.map((commit) => [commit.hash, commit]));
    const pullRequestById = new Map(signals.pullRequests.map((pullRequest) => [pullRequest.id, pullRequest]));

    const candidates = drafts.map((draft) => {
      const commitEvidence = draft.commitHashes
        .map((hash) => commitByHash.get(hash))
        .filter((commit): commit is NonNullable<typeof commit> => commit !== undefined)
        .map((commit) => ({
          kind: 'bitbucket-commit' as const,
          id: commit.hash,
          title: commit.message.length > 0 ? commit.message.slice(0, 300) : commit.hash,
          url: commit.url,
        }));
      const pullRequestEvidence = draft.pullRequestIds
        .map((id) => pullRequestById.get(id))
        .filter((pullRequest): pullRequest is NonNullable<typeof pullRequest> => pullRequest !== undefined)
        .map((pullRequest) => ({
          kind: 'bitbucket-pull-request' as const,
          id: pullRequest.id,
          title: pullRequest.title.slice(0, 300),
          url: pullRequest.url,
        }));

      return {
        displayName: draft.displayName,
        ...(draft.accountId === undefined ? {} : { accountId: draft.accountId }),
        score: draft.score,
        commits: draft.commits,
        pullRequests: draft.pullRequests,
        ...(draft.lastActiveAt === undefined ? {} : { lastActiveAt: draft.lastActiveAt }),
        evidence: [...pullRequestEvidence, ...commitEvidence].slice(0, 10),
      };
    });

    const limitations: string[] = [];
    if (signals.commits.length === 0 && signals.pullRequests.length === 0) {
      limitations.push('No commit or merged pull request touched this area in the fetched window.');
    }
    if (signals.pullRequests.length > 0) {
      limitations.push('Pull request paths come from the most recent 8 merged pull requests only.');
    }
    limitations.push('Ownership is inferred from history, not from Jira ownership fields or Teamwork Graph.');

    const validated = OwnershipResultSchema.safeParse({
      status: 'ok',
      report: {
        area: input.area,
        ...(repository.length === 0 ? {} : { repository }),
        candidates,
        generatedAt: now,
        limitations,
      },
    });

    if (!validated.success) {
      const issue = validated.error.issues[0];
      return {
        status: 'error',
        error: {
          code: 'upstream-failure',
          message: `Report failed its own contract: ${issue === undefined ? 'unknown mismatch' : `${issue.path.join('.')} ${issue.message}`}`,
          retryable: false,
        },
      };
    }
    return validated.data;
  } catch (error) {
    return { status: 'error', error: toToolError(error) };
  }
}
