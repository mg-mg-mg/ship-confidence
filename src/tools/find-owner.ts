import {
  FindOwnerInputSchema,
  OwnershipResultSchema,
  type EvidenceLink,
  type OwnershipResult,
} from '../shared/contracts';
import { rankOwners } from '../domain/ownership';
import { toToolError } from '../domain/errors';
import type { JiraOwnershipGateway } from '../services/jira-ownership';
import { parseOrError } from './validation';

export interface FindOwnerDeps {
  readonly owners: JiraOwnershipGateway;
  readonly now: () => Date;
}

/**
 * `find-owner` recommends who to ask about an area and links to the work that
 * supports each recommendation.
 */
export async function findOwner(rawInput: unknown, deps: FindOwnerDeps): Promise<OwnershipResult> {
  const parsed = parseOrError(FindOwnerInputSchema, rawInput);
  if (!parsed.ok) {
    return { status: 'error', error: parsed.error };
  }
  const input = parsed.value;

  try {
    const signals = await deps.owners.loadSignals(input.area);
    const now = deps.now().toISOString();
    const drafts = rankOwners(signals, { area: input.area, now, maxCandidates: input.maxCandidates });

    const commitByHash = new Map(signals.commits.map((commit) => [commit.hash, commit]));
    const pullRequestById = new Map(signals.pullRequests.map((pullRequest) => [pullRequest.id, pullRequest]));

    const candidates = drafts.map((draft) => {
      const issueAndCommitEvidence = draft.commitHashes
        .map((hash) => commitByHash.get(hash))
        .filter((commit): commit is NonNullable<typeof commit> => commit !== undefined)
        .map((commit): EvidenceLink => ({
          kind: commit.kind ?? 'bitbucket-commit',
          id: commit.hash,
          title: commit.message.length > 0 ? commit.message.slice(0, 300) : commit.hash,
          url: commit.url,
        }));
      const pullRequestEvidence = draft.pullRequestIds
        .map((id) => pullRequestById.get(id))
        .filter((pullRequest): pullRequest is NonNullable<typeof pullRequest> => pullRequest !== undefined)
        .map((pullRequest): EvidenceLink => ({
          kind: 'bitbucket-pull-request',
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
        evidence: [...pullRequestEvidence, ...issueAndCommitEvidence].slice(0, 10),
      };
    });

    const limitations: string[] = [];
    if (signals.commits.length === 0 && signals.pullRequests.length === 0) {
      limitations.push('No Jira issue mentioning this area was found in the fetched window.');
    }
    limitations.push('Ownership is inferred from Jira issue assignees and reporters ordered by last update.');
    limitations.push('Bitbucket history is not read: Forge rejects a manifest that mixes Bitbucket workspace scopes with Jira site scopes.');

    const validated = OwnershipResultSchema.safeParse({
      status: 'ok',
      report: {
        area: input.area,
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
