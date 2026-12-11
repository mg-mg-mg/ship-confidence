import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createConfluenceGateway, toPlainText } from '../src/services/confluence';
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

/** Storage of the real ADR page: one decision sentence, then the app macro. */
const MACRO_AFTER_PROSE = {
  storage: {
    value:
      '<p>During the 1.0.0 release review we decided to roll back the billing release.</p>' +
      '<ac:adf-extension><ac:adf-node type="extension"><ac:adf-node type="inline-extension"><ac:adf-node type="inline-extension-fallback"></ac:adf-node></ac:adf-node></ac:adf-node>' +
      '<ac:adf-parameter key="guest-params">{}</ac:adf-parameter>' +
      '<ac:adf-parameter key="extension-id"><ac:adf-parameter-value>ari:cloud:ecosystem::extension/f6d794f2-90f6-4d61-91af-4afa3c46d4ea/d50cfc5a/static/ship-confidence-macro</ac:adf-parameter-value></ac:adf-parameter>' +
      '<ac:adf-fallback><p>KAN 1.0.0 46.3/100 HIGH</p></ac:adf-fallback></ac:adf-extension>',
  },
};

/** A page that holds the macro and nothing else. */
const MACRO_ONLY = {
  storage: {
    value:
      '<ac:adf-extension><ac:adf-node type="extension"><ac:adf-parameter key="extension-id">' +
      'ari:cloud:ecosystem::extension/f6d794f2-90f6-4d61-91af-4afa3c46d4ea/d50cfc5a/static/ship-confidence-macro' +
      '</ac:adf-parameter><ac:adf-parameter key="guest-params">{}</ac:adf-parameter>' +
      '<ac:adf-fallback></ac:adf-fallback></ac:adf-extension>',
  },
};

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

  it('uses the installation site for gateway collection bases, result bases, and absolute page links', async () => {
    const gateway = 'https://api.atlassian.com/ex/confluence/abc';
    respond({
      _links: { base: `${gateway}/wiki` },
      results: [
        { id: '10', title: 'Decision', body: BODY, _links: { webui: '/spaces/ENG/pages/10' } },
        {
          id: '11', title: 'Decision', body: BODY,
          _links: { base: `${gateway}/wiki`, webui: '/wiki/spaces/ENG/pages/11' },
        },
        {
          id: '12', title: 'Decision', body: BODY,
          _links: { base: LINKED_SITE, webui: `${gateway}/wiki/spaces/ENG/pages/12?view=1#decision` },
        },
        { id: '13', title: 'Decision', body: BODY },
      ],
    });

    const pages = await createConfluenceGateway(SITE).searchPages(QUERY);

    expect(pages.map((page) => page.url)).toEqual([
      `${SITE}/wiki/spaces/ENG/pages/10`,
      `${SITE}/wiki/spaces/ENG/pages/11`,
      `${SITE}/wiki/spaces/ENG/pages/12?view=1#decision`,
      `${SITE}/wiki/pages/viewpage.action?pageId=13`,
    ]);
  });

  it('keeps prose but drops the ADF nodes of a Confluence app macro', () => {
    expect(toPlainText(MACRO_AFTER_PROSE.storage.value)).toBe(
      'During the 1.0.0 release review we decided to roll back the billing release.',
    );

    const macroStorage = MACRO_AFTER_PROSE.storage.value.replace(/^<p>[^<]*<\/p>/u, '');
    expect(toPlainText(macroStorage)).toBe('');
  });

  it('never quotes a macro extension id from a page that has no prose', async () => {
    respond({ results: [{ id: '20', title: 'ADR-14 rollback policy for billing', space: { key: 'SHIP' }, body: MACRO_ONLY }] });

    const result = await traceDecision({ topic: 'rollback policy' }, {
      confluence: createConfluenceGateway(SITE),
      now: () => new Date('2026-12-11T00:00:00.000Z'),
    });

    expect(result).toMatchObject({ status: 'ok', report: { decisions: [] } });
    expect(JSON.stringify(result)).not.toContain('ari:cloud:ecosystem');
    expect(JSON.stringify(result)).not.toContain('com.atlassian.ecosystem');
  });

  it('returns a matched page with an empty quote when its prose carries no decision', async () => {
    respond({
      results: [
        {
          id: '21',
          title: 'ADR-14 rollback policy for billing',
          space: { key: 'SHIP' },
          body: { storage: { value: '<p>The team meets on Tuesdays.</p>' } },
          version: { when: '2026-12-10T00:00:00.000Z' },
        },
      ],
    });

    const result = await traceDecision({ topic: 'rollback policy' }, {
      confluence: createConfluenceGateway(SITE),
      now: () => new Date('2026-12-11T00:00:00.000Z'),
    });

    expect(result).toMatchObject({
      status: 'ok',
      report: {
        decisions: [{ pageId: '21', title: 'ADR-14 rollback policy for billing', quote: '' }],
      },
    });
    if (result.status === 'ok') {
      expect(result.report.limitations.join(' ')).toContain('hold no sentence that quotes the decision');
    }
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
