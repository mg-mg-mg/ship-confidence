import api, { route } from '@forge/api';
import { z } from 'zod';
import type { PageSignal } from '../domain/decision';
import { isAtlassianApiGateway, parseHttpUrl } from './atlassian-links';
import { parseJsonResponse } from './http';

const ConfluenceSearchSchema = z.object({
  _links: z.object({ base: z.string().nullish() }).nullish(),
  results: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      type: z.string().nullish(),
      space: z.object({ key: z.string() }).nullish(),
      version: z
        .object({
          when: z.string().nullish(),
          by: z.object({ displayName: z.string().nullish() }).nullish(),
        })
        .nullish(),
      body: z.object({ storage: z.object({ value: z.string().nullish() }).nullish() }).nullish(),
      _links: z.object({ webui: z.string().nullish(), base: z.string().nullish() }).nullish(),
    }),
  ),
});

export interface DecisionSearchQuery {
  readonly topic: string;
  readonly spaceKeys?: readonly string[];
  /** Candidate pages to fetch before ranking; ranking trims to the caller's max. */
  readonly candidateLimit: number;
}

export interface ConfluenceGateway {
  searchPages(query: DecisionSearchQuery): Promise<readonly PageSignal[]>;
}

const ENTITIES: readonly (readonly [RegExp, string])[] = [
  [/&nbsp;/g, ' '],
  [/&amp;/g, '&'],
  [/&lt;/g, '<'],
  [/&gt;/g, '>'],
  [/&quot;/g, '"'],
  [/&#39;/g, "'"],
];

/**
 * Confluence renders an app macro as an ADF subtree (`ac:adf-extension`,
 * `ac:adf-node`, `ac:adf-parameter`, `ac:adf-fallback`). Those nodes carry the
 * app and extension ids, the macro parameter values and the rendered fallback —
 * not page prose — so they are removed before tags are stripped. Otherwise a
 * page that only holds a macro quotes its own extension id as body text.
 */
const ADF_ELEMENT = /<(ac:adf-[a-z0-9-]+)\b[^>]*>[\s\S]*?<\/\1\s*>/giu;
const ADF_SELF_CLOSING = /<ac:adf-[a-z0-9-]+\b[^>]*\/>/giu;
const ADF_STRIP_PASSES = 8;

function withoutAdfNodes(storageFormat: string): string {
  let current = storageFormat;
  for (let pass = 0; pass < ADF_STRIP_PASSES; pass += 1) {
    const next = current.replace(ADF_ELEMENT, ' ').replace(ADF_SELF_CLOSING, ' ');
    if (next === current) {
      return current;
    }
    current = next;
  }
  return current;
}

export function toPlainText(storageFormat: string): string {
  const withoutTags = withoutAdfNodes(storageFormat).replace(/<[^>]*>/gu, ' ');
  const decoded = ENTITIES.reduce((text, [pattern, replacement]) => text.replace(pattern, replacement), withoutTags);
  return decoded.replace(/\s+/gu, ' ').trim();
}

function escapeCql(value: string): string {
  return value.replace(/["\\]/gu, ' ');
}

function pageUrl(base: URL, webui: string | null | undefined, pageId: string, siteBase: URL): string {
  const absolute = parseHttpUrl(webui);
  if (absolute !== null && !isAtlassianApiGateway(absolute)) {
    return absolute.href;
  }

  const pageBase = absolute !== null || isAtlassianApiGateway(base) ? siteBase : base;
  const context = pageBase.pathname.replace(/\/+$/u, '') || '/wiki';
  const path = absolute === null ? webui?.trim() ?? '' : gatewayWebuiPath(absolute);
  const relative = path.replace(/^\/+/u, '');
  if (relative.length === 0) {
    return `${pageBase.origin}${context}/pages/viewpage.action?pageId=${encodeURIComponent(pageId)}`;
  }

  const pagePath = `/${relative}`;
  const prefix = pagePath.startsWith(`${context}/`) ? '' : context;
  return `${pageBase.origin}${prefix}${pagePath}`;
}

function gatewayWebuiPath(url: URL): string {
  const path = url.pathname.replace(/^\/ex\/confluence\/[^/]+(?=\/|$)/u, '');
  return path === '' || path === '/' ? '' : `${path}${url.search}${url.hash}`;
}

export function createConfluenceGateway(fallbackBaseUrl: string): ConfluenceGateway {
  return {
    async searchPages(query: DecisionSearchQuery): Promise<readonly PageSignal[]> {
      const term = escapeCql(query.topic);
      const spaceFilter =
        query.spaceKeys === undefined || query.spaceKeys.length === 0
          ? ''
          : ` AND space in (${query.spaceKeys.map((key) => `"${escapeCql(key)}"`).join(', ')})`;
      const cql = `type = page AND (title ~ "${term}" OR text ~ "${term}")${spaceFilter}`;

      const response = await api.asUser().requestConfluence(
        route`/wiki/rest/api/content/search?cql=${cql}&limit=${query.candidateLimit}&expand=body.storage,version,space`,
        { headers: { Accept: 'application/json' } },
      );
      const payload: z.output<typeof ConfluenceSearchSchema> = await parseJsonResponse(
        'Confluence content search',
        response,
        ConfluenceSearchSchema,
      );

      const siteBase = new URL(fallbackBaseUrl);
      const searchBase = parseHttpUrl(payload._links?.base) ?? siteBase;
      const pages: PageSignal[] = [];
      for (const item of payload.results) {
        const bodyText = toPlainText(item.body?.storage?.value ?? '');
        if (bodyText.length === 0) {
          continue;
        }
        const when = item.version?.when;
        const lastUpdated =
          when !== null && when !== undefined && Number.isFinite(Date.parse(when))
            ? new Date(when).toISOString()
            : new Date(0).toISOString();
        pages.push({
          id: item.id,
          title: item.title,
          spaceKey: item.space?.key ?? 'unknown',
          url: pageUrl(parseHttpUrl(item._links?.base) ?? searchBase, item._links?.webui, item.id, siteBase),
          lastUpdated,
          lastUpdatedBy: item.version?.by?.displayName ?? null,
          bodyText,
        });
      }
      return pages;
    },
  };
}
