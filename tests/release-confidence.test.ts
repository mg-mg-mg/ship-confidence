import { describe, expect, it, vi } from 'vitest';
import type { PageSignal } from '../src/domain/decision';
import { GatewayError } from '../src/domain/errors';
import type { OwnershipSignals } from '../src/domain/ownership';
import type { IssueSignal } from '../src/domain/risk';
import type { ReleaseConfidenceDeps } from '../src/handlers/deps';
import {
  deriveDecisionTopic,
  deriveOwnerAreas,
  handleMacroConfidenceRequest,
  handlePanelConfidenceRequest,
} from '../src/handlers/resolvers';
import type { ConfluenceGateway } from '../src/services/confluence';
import type { JiraGateway } from '../src/services/jira';
import type { JiraOwnershipGateway } from '../src/services/jira-ownership';
import {
  FindOwnerInputSchema,
  ReleaseConfidenceSchema,
  ReleaseRiskReportSchema,
  TraceDecisionInputSchema,
} from '../src/shared/contracts';

const NOW = '2026-12-11T12:00:00.000Z';
const VERSION = '2.4.0';
const SITE = 'https://example.atlassian.net';
const REPORT = ReleaseRiskReportSchema.parse({
  projectKey: 'SHIP',
  versionName: VERSION,
  released: false,
  score: 61,
  level: 'high',
  verdict: 'Ship only with an explicit go/no-go decision.',
  blockers: [],
  totals: { total: 1, done: 0, blocked: 1, overdue: 1, unassigned: 0 },
  factors: [
    { code: 'scope-growth', weight: 0.09, contribution: 1, summary: 'Scope changed.', evidence: [] },
    { code: 'overdue-issue', weight: 0.2, contribution: 20, summary: 'Work is overdue.', evidence: [] },
    {
      code: 'unresolved-blocker',
      weight: 0.34,
      contribution: 34,
      summary: 'An issue blocks release.',
      evidence: [{ kind: 'jira-issue', id: 'SHIP-2', title: 'SHIP-2', url: `${SITE}/browse/SHIP-2` }],
    },
    { code: 'stale-in-progress', weight: 0.09, contribution: 6, summary: 'Work is stale.', evidence: [] },
  ],
  generatedAt: NOW,
  limitations: [],
});

function issue(overrides: Partial<IssueSignal> = {}): IssueSignal {
  return {
    key: 'SHIP-1',
    summary: 'Fix payments before release',
    status: 'In Progress',
    statusCategory: 'in-progress',
    priority: 'highest',
    issueType: 'Bug',
    isBlocker: true,
    assigneeId: null,
    dueDate: '2026-12-01',
    updatedAt: NOW,
    url: `${SITE}/browse/SHIP-1`,
    ...overrides,
  };
}

const PAGES: readonly PageSignal[] = [1, 2, 3, 4].map((id) => ({
  id: `p-${id}`,
  title: `ADR-${id} ${VERSION} release decision`,
  spaceKey: 'ENG',
  url: `${SITE}/wiki/spaces/ENG/pages/${id}`,
  lastUpdated: NOW,
  lastUpdatedBy: 'Release reviewer',
  bodyText: 'We decided to hold the release until the unresolved blocker is fixed.',
}));

function ownershipSignals(area: string): OwnershipSignals {
  return {
    commits: [1, 2, 3, 4].map((id) => ({
      hash: `a-${id}`,
      authorName: `Owner ${id}`,
      authorAccountId: `account-${id}`,
      date: NOW,
      message: 'Fix incorrect rounding',
      paths: [`src/${area}/rounding.ts`],
      url: `https://bitbucket.org/team/repo/commits/a-${id}`,
    })),
    pullRequests: [],
  };
}

function fakeDependencies(issues: readonly IssueSignal[] = [issue({ components: ['billing', 'checkout', 'platform'] })]) {
  const now = (): Date => new Date(NOW);
  const loadRelease = vi.fn<JiraGateway['loadRelease']>().mockResolvedValue({
    version: { id: '1234', released: false, startDate: null, releaseDate: null, baselineIssueCount: null },
    issues,
    truncated: false,
  });
  const findUnreleasedVersion = vi.fn<JiraGateway['findUnreleasedVersion']>().mockResolvedValue(VERSION);
  const searchPages = vi.fn<ConfluenceGateway['searchPages']>().mockResolvedValue(PAGES);
  const loadSignals = vi.fn<JiraOwnershipGateway['loadSignals']>((area) => Promise.resolve(ownershipSignals(area)));
  const deps: ReleaseConfidenceDeps = {
    releaseRisk: () => ({ jira: { loadRelease, findUnreleasedVersion }, now }),
    traceDecision: () => ({ confluence: { searchPages }, now }),
    findOwner: () => ({ owners: { loadSignals }, now }),
    defaultProjectKey: () => 'SHIP',
  };
  return { deps, loadRelease, findUnreleasedVersion, searchPages, loadSignals };
}

function gate(): { readonly pending: Promise<void>; readonly open: () => void } {
  let open = (): void => {
    throw new Error('Promise executor did not run');
  };
  const pending = new Promise<void>((resolve) => {
    open = resolve;
  });
  return { pending, open };
}

describe('release confidence input derivation', () => {
  it('includes the version and the three highest contributions in order', () => {
    const topic = deriveDecisionTopic(REPORT);
    expect(topic).toMatch(/2\.4\.0.*unresolved blocker.*overdue issue.*stale in progress/u);
    expect(topic).not.toContain('scope growth');
  });

  it('keeps short and overlong topics within the trace contract', () => {
    const short = deriveDecisionTopic({ ...REPORT, versionName: '1', factors: [] });
    expect(short).toContain('1');
    expect(TraceDecisionInputSchema.safeParse({ topic: short }).success).toBe(true);

    const long = deriveDecisionTopic({ ...REPORT, versionName: ` ${'x'.repeat(220)} ` });
    expect(long).toBe(long.trim());
    expect(long.length).toBeLessThanOrEqual(200);
    expect(TraceDecisionInputSchema.safeParse({ topic: long }).success).toBe(true);
  });

  it('prioritizes issue components from the highest-contribution risks', () => {
    const areas = deriveOwnerAreas(REPORT, [
      issue({ components: ['auth'], labels: ['urgent'] }),
      issue({ key: 'SHIP-2', components: [' billing ', 'BILLING'], labels: ['checkout'] }),
    ]);
    expect(areas).toEqual(['billing', 'auth']);
  });

  it('uses labels for remaining slots and bounds areas to the ownership input contract', () => {
    const long = 'a'.repeat(230);
    const areas = deriveOwnerAreas(REPORT, [
      issue({ components: [' ', 'x', long], labels: [' Checkout ', 'platform'] }),
    ]);
    expect(areas).toEqual([long.slice(0, 200), 'Checkout']);
    for (const area of areas) {
      expect(FindOwnerInputSchema.safeParse({ area }).success).toBe(true);
    }
  });

  it('falls back to the top factor codes when metadata is missing', () => {
    expect(deriveOwnerAreas(REPORT, [issue({ labels: ['x', ' '] })])).toEqual([
      'unresolved-blocker',
      'overdue-issue',
    ]);
    expect(deriveOwnerAreas({ ...REPORT, factors: [] }, [])).toEqual([]);
  });
});

describe('release confidence resolvers', () => {
  it('fans out bounded requests concurrently after one release snapshot', async () => {
    const { deps, loadRelease, findUnreleasedVersion, searchPages, loadSignals } = fakeDependencies();
    const calls = gate();
    searchPages.mockImplementation(async () => {
      await calls.pending;
      return PAGES;
    });
    loadSignals.mockImplementation(async (area) => {
      await calls.pending;
      return ownershipSignals(area);
    });

    const pending = handleMacroConfidenceRequest({ payload: {} }, deps);
    try {
      await vi.waitFor(() => {
        expect(searchPages).toHaveBeenCalledTimes(1);
        expect(loadSignals).toHaveBeenCalledTimes(2);
      });
    } finally {
      calls.open();
    }
    const result = await pending;

    expect(findUnreleasedVersion).toHaveBeenCalledExactlyOnceWith('SHIP');
    expect(loadRelease).toHaveBeenCalledExactlyOnceWith({ projectKey: 'SHIP', versionName: VERSION });
    expect(searchPages.mock.calls[0]?.[0].candidateLimit).toBe(10);
    expect(searchPages.mock.calls[0]?.[0].topic).toContain(VERSION);
    expect(loadSignals.mock.calls).toEqual([['billing'], ['checkout']]);
    expect(result.risk.status).toBe('ok');
    if (result.decisionEvidence.status !== 'ok' || result.ownerRecommendations.status !== 'ok') {
      throw new Error('expected decisions and owners');
    }
    expect(result.decisionEvidence.report.decisions).toHaveLength(2);
    expect(result.ownerRecommendations.areas).toHaveLength(2);
    for (const area of result.ownerRecommendations.areas) {
      if (area.result.status !== 'ok') {
        throw new Error(`expected candidates for ${area.area}`);
      }
      expect(area.result.report.candidates).toHaveLength(2);
    }
  });

  it('keeps the risk and unaffected area when Confluence and one owner search fail', async () => {
    const { deps, findUnreleasedVersion, searchPages, loadSignals } = fakeDependencies();
    searchPages.mockRejectedValue(new GatewayError('permission-denied', 'Confluence access was refused'));
    loadSignals.mockImplementation((area) => area === 'billing'
      ? Promise.reject(new GatewayError('rate-limited', 'Jira is busy', true))
      : Promise.resolve(ownershipSignals(area)));
    const result = await handlePanelConfidenceRequest({ payload: { issueKey: 'SHIP-1', versionName: VERSION } }, deps);

    expect(findUnreleasedVersion).not.toHaveBeenCalled();
    expect(result.risk.status).toBe('ok');
    expect(result.decisionEvidence).toMatchObject({ status: 'error', error: { code: 'permission-denied' } });
    expect(result.ownerRecommendations).toMatchObject({
      status: 'ok',
      areas: [
        { area: 'billing', result: { status: 'error', error: { code: 'rate-limited', retryable: true } } },
        { area: 'checkout', result: { status: 'ok', report: { area: 'checkout' } } },
      ],
    });
    const json: unknown = JSON.parse(JSON.stringify(result));
    expect(ReleaseConfidenceSchema.parse(json)).toEqual(result);
  });

  it('preserves owners when the fetched snapshot cannot produce a valid risk report', async () => {
    const { deps, searchPages, loadSignals } = fakeDependencies([issue({ status: '', components: ['billing'] })]);
    const result = await handleMacroConfidenceRequest({ payload: { projectKey: 'SHIP', versionName: VERSION } }, deps);

    expect(result.risk.status).toBe('error');
    expect(result.decisionEvidence.status).toBe('error');
    expect(searchPages).not.toHaveBeenCalled();
    expect(loadSignals).toHaveBeenCalledExactlyOnceWith('billing');
    expect(result.ownerRecommendations).toMatchObject({
      status: 'ok',
      areas: [{ area: 'billing', result: { status: 'ok' } }],
    });
  });

  it('keeps the other sections when a dependency factory throws a long error', async () => {
    const { deps, searchPages } = fakeDependencies();
    const result = await handleMacroConfidenceRequest({ payload: {} }, {
      ...deps,
      traceDecision: () => {
        throw new GatewayError('rate-limited', 'Confluence is busy. '.repeat(100), true);
      },
    });

    expect(ReleaseConfidenceSchema.parse(result)).toMatchObject({
      risk: { status: 'ok' },
      decisionEvidence: { status: 'error', error: { code: 'rate-limited', retryable: true } },
      ownerRecommendations: { status: 'ok', areas: [{ result: { status: 'ok' } }, { result: { status: 'ok' } }] },
    });
    expect(searchPages).not.toHaveBeenCalled();
  });

  it('returns all section errors when Jira fails before fetching the snapshot', async () => {
    const { deps, loadRelease, searchPages, loadSignals } = fakeDependencies();
    loadRelease.mockRejectedValue(new GatewayError('not-found', 'Jira version does not exist'));
    const result = await handlePanelConfidenceRequest({ payload: { issueKey: 'SHIP-1', versionName: VERSION } }, deps);

    expect(ReleaseConfidenceSchema.parse(result)).toMatchObject({
      risk: { status: 'error', error: { code: 'not-found' } },
      decisionEvidence: { status: 'error' },
      ownerRecommendations: { status: 'error' },
    });
    expect(searchPages).not.toHaveBeenCalled();
    expect(loadSignals).not.toHaveBeenCalled();
  });

  it('returns a contract-checked invalid-input error before accessing any gateway', async () => {
    const { deps, findUnreleasedVersion, loadRelease, searchPages, loadSignals } = fakeDependencies();
    const result = await handlePanelConfidenceRequest({ payload: { issueKey: 123 } }, deps);

    expect(ReleaseConfidenceSchema.parse(result)).toMatchObject({
      risk: { status: 'error', error: { code: 'invalid-input' } },
      decisionEvidence: { status: 'error' },
      ownerRecommendations: { status: 'error' },
    });
    expect(findUnreleasedVersion).not.toHaveBeenCalled();
    expect(loadRelease).not.toHaveBeenCalled();
    expect(searchPages).not.toHaveBeenCalled();
    expect(loadSignals).not.toHaveBeenCalled();
  });
});

describe('release confidence contract', () => {
  it('round-trips all sections and rejects fields outside the bridge contract', async () => {
    const { deps } = fakeDependencies();
    const result = await handleMacroConfidenceRequest({ payload: {} }, deps);
    const json: unknown = JSON.parse(JSON.stringify(result));
    expect(ReleaseConfidenceSchema.parse(json)).toEqual(result);

    const { risk, decisionEvidence, ownerRecommendations } = result;
    if (risk.status !== 'ok' || decisionEvidence.status !== 'ok' || ownerRecommendations.status !== 'ok') {
      throw new Error('expected all sections to succeed');
    }
    expect(ReleaseConfidenceSchema.safeParse({ ...result, extra: true }).success).toBe(false);
    expect(ReleaseConfidenceSchema.safeParse({ ...result, risk: { ...risk, extra: true } }).success).toBe(false);
    const [firstArea] = ownerRecommendations.areas;
    if (firstArea === undefined) {
      throw new Error('expected an owner area');
    }
    expect(ReleaseConfidenceSchema.safeParse({
      ...result,
      ownerRecommendations: { ...ownerRecommendations, areas: [...ownerRecommendations.areas, firstArea] },
    }).success).toBe(false);
    expect(ReleaseConfidenceSchema.safeParse({
      ...result,
      ownerRecommendations: { ...ownerRecommendations, areas: [{ ...firstArea, area: 'a'.repeat(201) }] },
    }).success).toBe(false);
    expect(ReleaseConfidenceSchema.safeParse({
      ...result,
      decisionEvidence: { ...decisionEvidence, report: { ...decisionEvidence.report, topic: 't'.repeat(201) } },
    }).success).toBe(false);
    expect(ReleaseConfidenceSchema.safeParse({
      ...result,
      decisionEvidence: {
        ...decisionEvidence,
        report: {
          ...decisionEvidence.report,
          decisions: decisionEvidence.report.decisions.map((decision) => ({ ...decision, lastUpdated: '2026-12-11' })),
        },
      },
    }).success).toBe(false);
  });
});
