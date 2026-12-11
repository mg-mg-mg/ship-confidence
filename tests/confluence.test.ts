import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createConfluenceGateway } from '../src/services/confluence';
import type { HttpResponseLike } from '../src/services/http';
import { traceDecision } from '../src/tools/trace-decision';

const { asUser, requestConfluence } = vi.hoisted(() => {
  const requestConfluence = vi.fn<() => Promise<HttpResponseLike>>();
  return { requestConfluence, asUser: vi.fn(() => ({ requestConfluence })) };
});

vi.mock('@forge/api', () => ({ default: { asUser }, route: vi.fn() }));

const SITE = 'https://site.atlassian.net';
const LINKED_SITE = 'https://linked.atlassian.net';
const QUERY = { topic: 'release confidence', candidateLimit: 10 };
const BODY = { storage: { value: '<p>We decided to hold the release &amp; notify Support.</p>' } };

function respond(payload: unknown): void {
  requestConfluence.mockResolvedValueOnce({ ok: true, status: 200, json: () => Promise.resolve(payload) });
}

beforeEach(() => {
  asUser.mockClear();
  requestConfluence.mockReset();
});

describe('Confluence decision evidence', () => {
  it('uses the collection base for page URLs and preserves absolute and /wiki-prefixed links', async () => {
    respond({
      _links: { base: `${LINKED_SITE}/wiki/` },
      results: [
        { id: '10', title: 'Decision', body: BODY, _links: { webui: '/spaces/ENG/pages/10' } },
        { id: '11', title: 'Decision', body: BODY, _links: { webui: '/wiki/spaces/ENG/pages/11' } },
        { id: '12', title: 'Decision', body: BODY, _links: { webui: `${SITE}/wiki/spaces/ENG/pages/12` } },
        { id: '13', title: 'Decision', body: BODY },
      ],
    });

    const pages = await createConfluenceGateway(SITE).searchPages(QUERY);

    expect(asUser).toHaveBeenCalledTimes(1);
    expect(requestConfluence).toHaveBeenCalledTimes(1);
    expect(pages.map((page) => page.url)).toEqual([
      `${LINKED_SITE}/wiki/spaces/ENG/pages/10`,
      `${LINKED_SITE}/wiki/spaces/ENG/pages/11`,
      `${SITE}/wiki/spaces/ENG/pages/12`,
      `${LINKED_SITE}/wiki/pages/viewpage.action?pageId=13`,
    ]);
  });

  it('uses the result base or configured site when the collection has no base', async () => {
    respond({
      results: [
        { id: '10', title: 'Decision', body: BODY, _links: { webui: 'spaces/ENG/pages/10', base: LINKED_SITE } },
        { id: '11', title: 'Decision', body: BODY, _links: { webui: '/spaces/ENG/pages/11' } },
        { id: '12', title: 'Decision', body: BODY },
      ],
    });

    const pages = await createConfluenceGateway(`${SITE}/wiki`).searchPages(QUERY);

    expect(pages.map((page) => page.url)).toEqual([
      `${LINKED_SITE}/wiki/spaces/ENG/pages/10`,
      `${SITE}/wiki/spaces/ENG/pages/11`,
      `${SITE}/wiki/pages/viewpage.action?pageId=12`,
    ]);
  });

  it('quotes readable page text and omits pages without a readable body', async () => {
    respond({
      results: [
        { id: '10', title: 'Release decision with no body' },
        { id: '11', title: 'Release decision with no storage value', body: { storage: {} } },
        { id: '12', title: 'Release decision with empty markup', body: { storage: { value: '<p>&nbsp;</p>' } } },
        {
          id: '13',
          title: 'Release decision',
          space: { key: 'ENG' },
          body: BODY,
          version: { when: '2026-12-06T10:20:30.000+0130' },
        },
      ],
    });

    const result = await traceDecision({ topic: QUERY.topic }, {
      confluence: createConfluenceGateway(SITE),
      now: () => new Date('2026-12-11T00:00:00.000Z'),
    });

    expect(result).toMatchObject({
      status: 'ok',
      report: {
        decisions: [{
          pageId: '13',
          quote: 'We decided to hold the release & notify Support.',
          spaceKey: 'ENG',
          url: `${SITE}/wiki/pages/viewpage.action?pageId=13`,
          lastUpdated: '2026-12-06T08:50:30.000Z',
        }],
      },
    });
  });
});
