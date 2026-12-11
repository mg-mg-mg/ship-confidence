import { afterEach, describe, expect, it, vi } from 'vitest';
import { handleMacroConfidenceRequest, handlePanelConfidenceRequest } from '../src/handlers/resolvers';
import type { HttpResponseLike } from '../src/services/http';
import { createJiraGateway } from '../src/services/jira';

const { requestJira, requestConfluence } = vi.hoisted(() => ({
  requestJira: vi.fn<() => Promise<HttpResponseLike>>(),
  requestConfluence: vi.fn<() => Promise<HttpResponseLike>>(),
}));

vi.mock('@forge/api', () => ({
  default: { asUser: () => ({ requestJira, requestConfluence }) },
  route: vi.fn(),
}));

const SITE = 'https://ship-confidence-eval.atlassian.net';
const GATEWAY_ISSUE = {
  key: 'KAN-1',
  self: 'https://api.atlassian.com/ex/jira/abc/rest/api/3/issue/1',
  fields: {
    summary: 'Review billing deployment',
    status: { name: 'To Do', statusCategory: { key: 'new' } },
    issuetype: { name: 'Task' },
    priority: { name: 'Highest' },
    components: [{ name: 'billing' }],
    updated: '2026-12-11T00:00:00.000Z',
    assignee: { accountId: 'reviewer', displayName: 'Release reviewer' },
  },
};

function jsonResponse(payload: unknown): HttpResponseLike {
  return { ok: true, status: 200, json: () => Promise.resolve(payload) };
}

function respond(payload: unknown): void {
  requestJira.mockResolvedValueOnce(jsonResponse(payload));
}

afterEach(() => {
  requestJira.mockReset();
  requestConfluence.mockReset();
  vi.unstubAllEnvs();
});

describe('Jira release evidence', () => {
  it('links issues returned by the Forge API gateway to the installation site', async () => {
    respond([{ id: '1', name: '1.0.0' }]);
    respond({
      issues: [
        GATEWAY_ISSUE,
        { key: 'KAN-2', self: 'https://linked.atlassian.net/rest/api/3/issue/2', fields: GATEWAY_ISSUE.fields },
        { key: 'KAN-3', fields: GATEWAY_ISSUE.fields },
      ],
    });

    const release = await createJiraGateway(SITE).loadRelease({ projectKey: 'KAN', versionName: '1.0.0' });

    expect(release.issues.map((issue) => issue.url)).toEqual([
      'https://ship-confidence-eval.atlassian.net/browse/KAN-1',
      'https://linked.atlassian.net/browse/KAN-2',
      'https://ship-confidence-eval.atlassian.net/browse/KAN-3',
    ]);
  });

  it.each([
    { view: 'Jira panel', resolve: handlePanelConfidenceRequest, payload: { issueKey: 'KAN-1', versionName: '1.0.0' } },
    { view: 'Confluence macro', resolve: handleMacroConfidenceRequest, payload: { projectKey: 'KAN', versionName: '1.0.0' } },
  ])('uses the Forge request site for evidence in the $view', async ({ resolve, payload }) => {
    vi.stubEnv('SHIP_CONFIDENCE_SITE_URL', undefined);
    respond([{ id: '1', name: '1.0.0' }]);
    respond({ issues: [GATEWAY_ISSUE] });
    requestJira.mockResolvedValue(jsonResponse({ issues: [GATEWAY_ISSUE] }));
    requestConfluence.mockResolvedValue(jsonResponse({
      _links: { base: 'https://api.atlassian.com/ex/confluence/abc/wiki' },
      results: [{
        id: '10',
        title: 'ADR-10 billing deployment',
        body: { storage: { value: '<p>We decided to roll back the billing deployment.</p>' } },
        _links: { webui: '/spaces/ENG/pages/10' },
      }],
    }));

    const result = await resolve({ payload, context: { siteUrl: SITE } });

    const jiraUrl = `${SITE}/browse/KAN-1`;
    expect(result.risk).toMatchObject({
      status: 'ok',
      report: { factors: [{ code: 'unresolved-blocker', evidence: [{ url: jiraUrl }] }] },
    });
    expect(result.decisionEvidence).toMatchObject({
      status: 'ok',
      report: { decisions: [{ url: `${SITE}/wiki/spaces/ENG/pages/10` }] },
    });
    expect(result.ownerRecommendations).toMatchObject({
      status: 'ok',
      areas: [{ result: { status: 'ok', report: { candidates: [{ evidence: [{ url: jiraUrl }] }] } } }],
    });
  });
});
