import { describe, expect, it } from 'vitest';
import { rankOwners, type CommitSignal, type OwnershipSignals, type PullRequestSignal } from '../src/domain/ownership';

const NOW = '2026-12-11T00:00:00.000Z';

function commit(overrides: Partial<CommitSignal> = {}): CommitSignal {
  return {
    hash: 'abc123',
    authorName: 'Alice',
    authorAccountId: 'acc-alice',
    date: '2026-12-01T00:00:00.000Z',
    message: 'fix invoice rounding',
    paths: ['src/billing/invoice/rounding.ts'],
    url: 'https://bitbucket.org/acme/repo/commits/abc123',
    ...overrides,
  };
}

function pullRequest(overrides: Partial<PullRequestSignal> = {}): PullRequestSignal {
  return {
    id: '42',
    title: 'Rework invoice totals',
    authorName: 'Bob',
    authorAccountId: 'acc-bob',
    updatedOn: '2026-12-05T00:00:00.000Z',
    paths: ['src/billing/invoice/totals.ts'],
    url: 'https://bitbucket.org/acme/repo/pull-requests/42',
    ...overrides,
  };
}

function signals(overrides: Partial<OwnershipSignals> = {}): OwnershipSignals {
  return { commits: [], pullRequests: [], ...overrides };
}

describe('rankOwners', () => {
  it('ranks the recent author above an author who left the area a year ago', () => {
    const result = rankOwners(
      signals({
        commits: [
          commit({ hash: 'recent', authorName: 'Alice', authorAccountId: 'acc-alice', date: '2026-12-01T00:00:00.000Z' }),
          commit({ hash: 'old', authorName: 'Carol', authorAccountId: 'acc-carol', date: '2025-01-01T00:00:00.000Z' }),
        ],
      }),
      { area: 'billing/invoice', now: NOW, maxCandidates: 3 },
    );

    expect(result[0]?.displayName).toBe('Alice');
    expect(result[0]?.score).toBeGreaterThan(result[1]?.score ?? 0);
    expect(result[0]?.lastActiveAt).toBe('2026-12-01T00:00:00.000Z');
  });

  it('weights a merged pull request above a single commit', () => {
    const result = rankOwners(
      signals({
        commits: [commit({ hash: 'c1', authorName: 'Alice', authorAccountId: 'acc-alice' })],
        pullRequests: [pullRequest({ id: '7', authorName: 'Bob', authorAccountId: 'acc-bob' })],
      }),
      { area: 'billing', now: NOW, maxCandidates: 3 },
    );

    expect(result[0]?.displayName).toBe('Bob');
    expect(result[0]?.pullRequests).toBe(1);
  });

  it('ignores work outside the requested area', () => {
    const result = rankOwners(
      signals({ commits: [commit({ paths: ['src/frontend/button.tsx'] })] }),
      { area: 'billing/invoice', now: NOW, maxCandidates: 3 },
    );
    expect(result).toEqual([]);
  });

  it('caps the number of candidates and their evidence', () => {
    const commits = Array.from({ length: 9 }, (_value, index) =>
      commit({ hash: `h${index}`, authorName: `Dev ${index}`, authorAccountId: `acc-${index}` }),
    );
    const result = rankOwners(signals({ commits }), { area: 'billing', now: NOW, maxCandidates: 2 });

    expect(result).toHaveLength(2);
    expect(result[0]?.commitHashes.length).toBeLessThanOrEqual(5);
  });

  it('never reports confidence above 1', () => {
    const commits = Array.from({ length: 40 }, (_value, index) => commit({ hash: `h${index}` }));
    const result = rankOwners(signals({ commits }), { area: 'billing', now: NOW, maxCandidates: 1 });
    expect(result[0]?.score).toBeLessThanOrEqual(1);
  });
});
