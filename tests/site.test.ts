import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { HttpResponseLike } from '../src/services/http';

const { requestJira } = vi.hoisted(() => ({ requestJira: vi.fn<() => Promise<HttpResponseLike>>() }));

vi.mock('@forge/api', () => ({
  default: { asUser: () => ({ requestJira }) },
  route: (strings: TemplateStringsArray): string => strings.join(''),
}));

const { currentSiteUrl } = await import('../src/services/site');

beforeEach(() => {
  requestJira.mockReset();
});

describe('currentSiteUrl', () => {
  it('returns the site base url from Jira server info', async () => {
    requestJira.mockResolvedValue({
      ok: true,
      status: 200,
      json: () => Promise.resolve({ baseUrl: 'https://ship-confidence-eval.atlassian.net', version: '100' }),
    });
    await expect(currentSiteUrl()).resolves.toBe('https://ship-confidence-eval.atlassian.net');
  });

  it('returns nothing when Jira refuses the call', async () => {
    requestJira.mockResolvedValue({ ok: false, status: 401, json: () => Promise.resolve({}) });
    await expect(currentSiteUrl()).resolves.toBeUndefined();
  });

  it('returns nothing for a gateway host or a malformed body', async () => {
    requestJira.mockResolvedValue({
      ok: true,
      status: 200,
      json: () => Promise.resolve({ baseUrl: 'https://api.atlassian.com/ex/jira/abc' }),
    });
    await expect(currentSiteUrl()).resolves.toBeUndefined();

    requestJira.mockResolvedValue({ ok: true, status: 200, json: () => Promise.resolve({ baseUrl: 42 }) });
    await expect(currentSiteUrl()).resolves.toBeUndefined();
  });

  it('returns nothing when the request itself fails', async () => {
    requestJira.mockRejectedValue(new Error('Forge runtime unavailable'));
    await expect(currentSiteUrl()).resolves.toBeUndefined();
  });
});
