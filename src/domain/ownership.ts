/**
 * Ownership inference from Jira issues and repository history.
 *
 * Jira issues and commits touching the area are weighted by recency. Merged
 * pull requests carry more weight than a single issue or commit.
 */

export interface CommitSignal {
  /** Jira activity has the same weight as a commit and contributes its own evidence. */
  readonly kind?: 'jira-issue';
  readonly hash: string;
  readonly authorName: string;
  readonly authorAccountId: string | null;
  readonly date: string;
  readonly message: string;
  readonly paths: readonly string[];
  readonly url: string;
}

export interface PullRequestSignal {
  readonly id: string;
  readonly title: string;
  readonly authorName: string;
  readonly authorAccountId: string | null;
  readonly updatedOn: string;
  readonly paths: readonly string[];
  readonly url: string;
}

export interface OwnershipSignals {
  readonly commits: readonly CommitSignal[];
  readonly pullRequests: readonly PullRequestSignal[];
}

export interface OwnerDraft {
  readonly displayName: string;
  readonly accountId?: string;
  readonly score: number;
  readonly commits: number;
  readonly pullRequests: number;
  readonly lastActiveAt?: string;
  readonly commitHashes: readonly string[];
  readonly pullRequestIds: readonly string[];
}

const DAY_MS = 86_400_000;
/** Weight halves every 180 days, so an area's recent maintainer wins. */
const HALF_LIFE_DAYS = 180;
const COMMIT_WEIGHT = 1;
const PULL_REQUEST_WEIGHT = 1.6;
/** Weighted touches needed to reach full confidence. */
const FULL_CONFIDENCE_WEIGHT = 6;

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function round(value: number, digits: number): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function recencyFactor(date: string, now: string): number {
  const then = Date.parse(date);
  const current = Date.parse(now);
  if (!Number.isFinite(then) || !Number.isFinite(current)) {
    return 0.1;
  }
  const ageDays = Math.max(0, (current - then) / DAY_MS);
  return 0.5 ** (ageDays / HALF_LIFE_DAYS);
}

function matchesArea(path: string, area: string): boolean {
  return path.toLowerCase().includes(area.toLowerCase());
}

interface Bucket {
  displayName: string;
  accountId: string | null;
  weight: number;
  commits: number;
  pullRequests: number;
  lastActiveAt: string | null;
  commitHashes: string[];
  pullRequestIds: string[];
}

function bucketKey(name: string, accountId: string | null): string {
  return accountId ?? `name:${name.toLowerCase()}`;
}

export interface RankOwnersOptions {
  readonly area: string;
  readonly now: string;
  readonly maxCandidates: number;
}

export function rankOwners(signals: OwnershipSignals, options: RankOwnersOptions): readonly OwnerDraft[] {
  const buckets = new Map<string, Bucket>();

  const bucketFor = (name: string, accountId: string | null): Bucket => {
    const key = bucketKey(name, accountId);
    const existing = buckets.get(key);
    if (existing !== undefined) {
      return existing;
    }
    const created: Bucket = {
      displayName: name,
      accountId,
      weight: 0,
      commits: 0,
      pullRequests: 0,
      lastActiveAt: null,
      commitHashes: [],
      pullRequestIds: [],
    };
    buckets.set(key, created);
    return created;
  };

  const touch = (bucket: Bucket, date: string): void => {
    if (!Number.isFinite(Date.parse(date))) {
      return;
    }
    if (bucket.lastActiveAt === null || Date.parse(date) > Date.parse(bucket.lastActiveAt)) {
      bucket.lastActiveAt = date;
    }
  };

  for (const commit of signals.commits) {
    if (!commit.paths.some((path) => matchesArea(path, options.area))) {
      continue;
    }
    const bucket = bucketFor(commit.authorName, commit.authorAccountId);
    bucket.weight += COMMIT_WEIGHT * recencyFactor(commit.date, options.now);
    if (commit.kind !== 'jira-issue') {
      bucket.commits += 1;
    }
    bucket.commitHashes.push(commit.hash);
    touch(bucket, commit.date);
  }

  for (const pullRequest of signals.pullRequests) {
    if (!pullRequest.paths.some((path) => matchesArea(path, options.area))) {
      continue;
    }
    const bucket = bucketFor(pullRequest.authorName, pullRequest.authorAccountId);
    bucket.weight += PULL_REQUEST_WEIGHT * recencyFactor(pullRequest.updatedOn, options.now);
    bucket.pullRequests += 1;
    bucket.pullRequestIds.push(pullRequest.id);
    touch(bucket, pullRequest.updatedOn);
  }

  return [...buckets.values()]
    .sort((left, right) => right.weight - left.weight)
    .slice(0, options.maxCandidates)
    .map((bucket): OwnerDraft => ({
      displayName: bucket.displayName,
      ...(bucket.accountId === null ? {} : { accountId: bucket.accountId }),
      score: round(clamp01(bucket.weight / FULL_CONFIDENCE_WEIGHT), 2),
      commits: bucket.commits,
      pullRequests: bucket.pullRequests,
      ...(bucket.lastActiveAt === null ? {} : { lastActiveAt: bucket.lastActiveAt }),
      commitHashes: bucket.commitHashes.slice(0, 5),
      pullRequestIds: bucket.pullRequestIds.slice(0, 5),
    }));
}
