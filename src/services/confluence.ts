import api, { route } from '@forge/api';
import { z } from 'zod';
import type { PageSignal } from '../domain/decision';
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

export function toPlainText(storageFormat: string): string {
  const withoutTags = storageFormat.replace(/<[^>]*>/gu, ' ');
  const decoded = ENTITIES.reduce((text, [pattern, replacement]) => text.replace(pattern, replacement), withoutTags);
  return decoded.replace(/\s+/gu, ' ').trim();
}

function escapeCql(value: string): string {
  return value.replace(/["\\]/gu, ' ');
}

function parseHttpUrl(value: string | null | undefined): URL | null {
  const url = URL.parse(value ?? '');
  return url?.protocol === 'https:' || url?.protocol === 'http:' ? url : null;
}

function pageUrl(base: URL, webui: string | null | undefined, pageId: string): string {
  const absolute = parseHttpUrl(webui);
  if (absolute !== null) {
    return absolute.href;
  }

  const context = base.pathname.replace(/\/+$/u, '') || '/wiki';
  const relative = webui?.trim().replace(/^\/+/u, '') ?? '';
  if (relative.length === 0) {
    return `${base.origin}${context}/pages/viewpage.action?pageId=${encodeURIComponent(pageId)}`;
  }

  const path = `/${relative}`;
  const prefix = path.startsWith(`${context}/`) ? '' : context;
  return `${base.origin}${prefix}${path}`;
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

      const searchBase = parseHttpUrl(payload._links?.base) ?? new URL(fallbackBaseUrl);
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
          url: pageUrl(parseHttpUrl(item._links?.base) ?? searchBase, item._links?.webui, item.id),
          lastUpdated,
          lastUpdatedBy: item.version?.by?.displayName ?? null,
          bodyText,
        });
      }
      return pages;
    },
  };
}
