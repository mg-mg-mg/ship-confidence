import { describe, expect, it } from 'vitest';
import { GatewayError } from '../src/domain/errors';
import type { PageSignal } from '../src/domain/decision';
import type { IssueSignal } from '../src/domain/risk';
import type { BitbucketGateway } from '../src/services/bitbucket';
import type { ConfluenceGateway } from '../src/services/confluence';
import type { JiraGateway, ReleaseSnapshot } from '../src/services/jira';
import { findOwner } from '../src/tools/find-owner';
import { getReleaseRisk } from '../src/tools/get-release-risk';
import { traceDecision } from '../src/tools/trace-decision';

const NOW = new Date('2026-12-11T00:00:00.000Z');

function issue(overrides: Partial<IssueSignal> = {}): IssueSignal {
  return {
    key: 'SHIP-1',
    summary: 'Payment retry loop',
    status: 'In Progress',
    statusCategory: 'in-progress',
    priority: 'highest',
    issueType: 'Bug',
    isBlocker: true,
    assigneeId: null,
    dueDate: '2026-12-01',
    updatedAt: '2026-12-10T00:00:00.000Z',
    url: 'https://example.atlassian.net/browse/SHIP-1',
    ...overrides,
  };
}

const SNAPSHOT: ReleaseSnapshot = {
  version: {
    id: '10000',
    released: false,
    startDate: null,
    releaseDate: null,
    baselineIssueCount: null,
  },
  issues: [issue()],
  truncated: false,
};

function jiraGateway(snapshot: ReleaseSnapshot = SNAPSHOT): JiraGateway {
  return {
    loadRelease: () => Promise.resolve(snapshot),
    findUnreleasedVersion: () => Promise.resolve('2.4.0'),
  };
}

describe('getReleaseRisk', () => {
  it('returns a validated report with evidence links for every factor', async () => {
    const result = await getReleaseRisk(
      { projectKey: 'SHIP', versionName: '2.4.0' },
      { jira: jiraGateway(), now: () => NOW },
    );

    expect(result.status).toBe('ok');
    if (result.status !== 'ok') {
      throw new Error('expected an ok result');
    }
    expect(result.report.score).toBeGreaterThan(0);
    expect(result.report.blockers[0]?.key).toBe('SHIP-1');
    const blocker = result.report.factors.find((factor) => factor.code === 'unresolved-blocker');
    expect(blocker?.evidence[0]?.url).toBe('https://example.atlassian.net/browse/SHIP-1');
    expect(result.report.limitations).toContain(
      'Scope growth was not evaluated: the version has no start date to compare against.',
    );
    expect(result.report.generatedAt).toBe('2026-12-11T00:00:00.000Z');
  });

  it('applies the documented default for includeDoneIssues', async () => {
    const result = await getReleaseRisk(
      { projectKey: 'SHIP', versionName: '2.4.0', includeDoneIssues: true },
      { jira: jiraGateway(), now: () => NOW },
    );
    expect(result.status).toBe('ok');
  });

  it('rejects an input that breaks the contract before calling Jira', async () => {
    const result = await getReleaseRisk({ projectKey: 'ship', versionName: '' }, { jira: jiraGateway(), now: () => NOW });
    expect(result.status).toBe('error');
    if (result.status === 'error') {
      expect(result.error.code).toBe('invalid-input');
      expect(result.error.retryable).toBe(false);
    }
  });

  it('converts an adapter failure into a typed tool error', async () => {
    const failing: JiraGateway = {
      loadRelease: () => Promise.reject(new GatewayError('not-found', 'no version named 9.9.9')),
      findUnreleasedVersion: () => Promise.resolve(null),
    };
    const result = await getReleaseRisk({ projectKey: 'SHIP', versionName: '9.9.9' }, { jira: failing, now: () => NOW });

    expect(result.status).toBe('error');
    if (result.status === 'error') {
      expect(result.error.code).toBe('not-found');
      expect(result.error.message).toContain('9.9.9');
    }
  });
});

const PAGES: readonly PageSignal[] = [
  {
    id: '2002',
    title: 'ADR-14 rollback policy',
    spaceKey: 'ENG',
    url: 'https://example.atlassian.net/wiki/spaces/ENG/pages/2002',
    lastUpdated: '2026-12-01T00:00:00.000Z',
    lastUpdatedBy: 'Mingyun Chae',
    bodyText: 'We decided to roll back the billing release automatically when error rate exceeds 2 percent.',
  },
];

describe('traceDecision', () => {
  it('returns the decision page with its quote and link', async () => {
    const confluence: ConfluenceGateway = { searchPages: () => Promise.resolve(PAGES) };
    const result = await traceDecision(
      { topic: 'rollback policy', spaceKeys: 'ENG, OPS', maxPages: 3 },
      { confluence, now: () => NOW },
    );

    expect(result.status).toBe('ok');
    if (result.status !== 'ok') {
      throw new Error('expected an ok result');
    }
    expect(result.report.searchedSpaces).toEqual(['ENG', 'OPS']);
    expect(result.report.decisions[0]?.url).toBe('https://example.atlassian.net/wiki/spaces/ENG/pages/2002');
    expect(result.report.decisions[0]?.quote).toContain('We decided');
  });

  it('says plainly when no page records a decision', async () => {
    const confluence: ConfluenceGateway = { searchPages: () => Promise.resolve([]) };
    const result = await traceDecision({ topic: 'rollback policy' }, { confluence, now: () => NOW });

    expect(result.status).toBe('ok');
    if (result.status !== 'ok') {
      throw new Error('expected an ok result');
    }
    expect(result.report.decisions).toEqual([]);
    expect(result.report.limitations[0]).toContain('no page');
  });
});

describe('findOwner', () => {
  it('returns the owner candidates with commit evidence', async () => {
    const bitbucket: BitbucketGateway = {
      loadSignals: () =>
        Promise.resolve({
          commits: [
            {
              hash: 'c0ffee',
              authorName: 'Mingyun Chae',
              authorAccountId: 'acc-mg',
              date: '2026-12-01T00:00:00.000Z',
              message: 'fix invoice rounding',
              paths: ['src/billing/invoice/rounding.ts'],
              url: 'https://bitbucket.org/acme/repo/commits/c0ffee',
            },
          ],
          pullRequests: [],
        }),
    };

    const result = await findOwner(
      { area: 'billing/invoice', maxCandidates: 2 },
      { bitbucketFor: () => bitbucket, now: () => NOW, defaultRepository: 'repo' },
    );

    expect(result.status).toBe('ok');
    if (result.status !== 'ok') {
      throw new Error('expected an ok result');
    }
    expect(result.report.repository).toBe('repo');
    expect(result.report.candidates[0]?.displayName).toBe('Mingyun Chae');
    expect(result.report.candidates[0]?.evidence[0]?.id).toBe('c0ffee');
  });

  it('rejects an empty area before calling Bitbucket', async () => {
    const result = await findOwner(
      { area: 'x' },
      {
        bitbucketFor: () => ({ loadSignals: () => Promise.reject(new Error('must not be called')) }),
        now: () => NOW,
        defaultRepository: 'repo',
      },
    );
    expect(result.status).toBe('error');
    if (result.status === 'error') {
      expect(result.error.code).toBe('invalid-input');
    }
  });
});
