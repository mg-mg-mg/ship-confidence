import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { HttpResponseLike } from '../src/services/http';

const { requestJira, requestConfluence } = vi.hoisted(() => ({
  requestJira: vi.fn<() => Promise<HttpResponseLike>>(),
  requestConfluence: vi.fn<() => Promise<HttpResponseLike>>(),
}));

vi.mock('@forge/api', () => ({
  default: { asUser: () => ({ requestJira, requestConfluence }) },
  route: (strings: TemplateStringsArray): string => strings.join(''),
}));

const { actionInputs, actionSiteUrl, releaseRiskAction, traceDecisionAction } = await import('../src/handlers/actions');

beforeEach(() => {
  requestJira.mockReset();
  requestJira.mockResolvedValue({ ok: false, status: 404, json: () => Promise.resolve({}) });
});

describe('actionInputs', () => {
  it('keeps the inputs that Forge passes at the top level and drops the context', () => {
    const payload = {
      projectKey: 'KAN',
      versionName: '1.0.0',
      includeDoneIssues: true,
      context: { cloudId: '0ef63b29-5d93-4017-a900-c055704ea9d9', moduleKey: 'get-release-risk' },
    };
    expect(actionInputs(payload)).toEqual({ projectKey: 'KAN', versionName: '1.0.0', includeDoneIssues: true });
  });

  it('unwraps an MCP tools/call request that arrives as name plus arguments', () => {
    expect(actionInputs({ name: 'get-release-risk', arguments: { projectKey: 'SHIP', versionName: '2.4.0' } })).toEqual({
      projectKey: 'SHIP',
      versionName: '2.4.0',
    });
  });

  it('passes a non-object payload through so the tool contract reports the shape error', () => {
    expect(actionInputs(undefined)).toBeUndefined();
    expect(actionInputs(null)).toBeNull();
    expect(actionInputs('KAN')).toBe('KAN');
  });

  it('keeps inputs named like the wrapper fields when there is no context', () => {
    expect(actionInputs({ area: 'billing', maxCandidates: 2 })).toEqual({ area: 'billing', maxCandidates: 2 });
  });
});

describe('actionSiteUrl', () => {
  it('uses context.siteUrl and reduces it to the site origin', () => {
    expect(actionSiteUrl({ context: { siteUrl: 'https://ship-confidence.atlassian.net/wiki/spaces/SHIP' } })).toBe(
      'https://ship-confidence.atlassian.net',
    );
  });

  it('falls back to the url of the issue or page the invocation came from', () => {
    expect(
      actionSiteUrl({ context: { jira: { url: 'https://ship-confidence-eval.atlassian.net/browse/KAN-1' } } }),
    ).toBe('https://ship-confidence-eval.atlassian.net');
    expect(actionSiteUrl({ context: { confluence: { url: 'https://ship-confidence-eval.atlassian.net/wiki/x' } } })).toBe(
      'https://ship-confidence-eval.atlassian.net',
    );
  });

  it('never returns the api gateway host or a malformed url', () => {
    expect(actionSiteUrl({ context: { siteUrl: 'https://api.atlassian.com/ex/jira/abc' } })).toBeUndefined();
    expect(actionSiteUrl({ context: { siteUrl: 'not a url' } })).toBeUndefined();
    expect(actionSiteUrl({ context: { cloudId: 'abc' } })).toBeUndefined();
    expect(actionSiteUrl({ projectKey: 'KAN' })).toBeUndefined();
  });
});

describe('action handlers read the real payload', () => {
  it('reports the missing input by name instead of failing on an undefined payload', async () => {
    const result = await releaseRiskAction({ projectKey: 'KAN', context: { cloudId: 'abc' } });
    expect(result.status).toBe('error');
    expect(result.status === 'error' ? result.error.message : '').toContain('versionName');
  });

  it('reports the missing topic by name for trace-decision', async () => {
    const result = await traceDecisionAction({ context: { cloudId: 'abc' } });
    expect(result.status).toBe('error');
    expect(result.status === 'error' ? result.error.message : '').toContain('topic');
  });

  it('reads the site url from Jira when the payload has no context url', async () => {
    requestJira.mockResolvedValue({
      ok: true,
      status: 200,
      json: () => Promise.resolve({ baseUrl: 'https://ship-confidence-eval.atlassian.net' }),
    });
    await releaseRiskAction({ projectKey: 'KAN' });
    expect(requestJira).toHaveBeenCalledTimes(1);
  });
});
