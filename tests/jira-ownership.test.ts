import { describe, expect, it, vi } from 'vitest';
import type { HttpResponseLike } from '../src/services/http';
import { createJiraOwnershipGateway } from '../src/services/jira-ownership';
import { findOwner } from '../src/tools/find-owner';

const { requestJira } = vi.hoisted(() => ({
  requestJira: vi.fn<() => Promise<HttpResponseLike>>(),
}));

vi.mock('@forge/api', () => ({
  default: { asUser: () => ({ requestJira }) },
  route: vi.fn(),
}));

describe('Jira owner evidence', () => {
  it('uses the matched Jira issues as evidence with normalized activity dates', async () => {
    requestJira.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: () => Promise.resolve({
        issues: [
          {
            key: 'SHIP-12',
            self: 'https://api.atlassian.com/ex/jira/abc/rest/api/3/issue/12',
            fields: {
              summary: 'Check invoice retries',
              updated: '2026-12-06T10:20:30.000+0000',
              assignee: { accountId: 'jira-ada', displayName: 'Ada' },
              components: [{ name: 'Platform' }],
              labels: ['invoice'],
            },
          },
          {
            key: 'SHIP-13',
            fields: {
              summary: 'Review invoice samples',
              updated: 'unknown',
              reporter: { accountId: 'jira-sam', displayName: 'Sam' },
            },
          },
        ],
      }),
    });

    const result = await findOwner({ area: 'invoice' }, {
      owners: createJiraOwnershipGateway('https://example.atlassian.net'),
      now: () => new Date('2026-12-11T00:00:00.000Z'),
    });

    expect(result.status).toBe('ok');
    if (result.status !== 'ok') {
      throw new Error('expected an ownership report');
    }
    expect(result.report.candidates).toEqual([{
      displayName: 'Ada',
      accountId: 'jira-ada',
      score: 0.16,
      commits: 0,
      pullRequests: 0,
      lastActiveAt: '2026-12-06T10:20:30.000Z',
      evidence: [{
        kind: 'jira-issue',
        id: 'SHIP-12',
        title: 'SHIP-12 Check invoice retries',
        url: 'https://example.atlassian.net/browse/SHIP-12',
      }],
    }]);
  });
});
