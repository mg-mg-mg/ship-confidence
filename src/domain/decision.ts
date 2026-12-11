/**
 * Decision tracing over Confluence pages.
 *
 * Confluence search already narrows the candidate set; this module decides which
 * pages actually record a *decision* and pulls the sentence that proves it, so an
 * agent can answer "who decided what, and why" with a quote and a page link.
 */

export interface PageSignal {
  readonly id: string;
  readonly title: string;
  readonly spaceKey: string;
  readonly url: string;
  readonly lastUpdated: string;
  readonly lastUpdatedBy: string | null;
  /** Plain-text body (storage format stripped by the adapter). */
  readonly bodyText: string;
}

export interface DecisionEvidence {
  readonly pageId: string;
  readonly title: string;
  readonly spaceKey: string;
  readonly url: string;
  readonly lastUpdated: string;
  readonly lastUpdatedBy?: string;
  readonly quote: string;
  readonly relevance: number;
  readonly matchedSignals: readonly string[];
}

const DECISION_MARKERS: readonly { readonly label: string; readonly pattern: RegExp }[] = [
  { label: 'explicit decision', pattern: /\b(decided|decision|we will|we chose|chose to|agreed|approved|rejected)\b/i },
  { label: 'architecture record', pattern: /\b(adr[-\s]?\d+|architecture decision)\b/i },
  { label: 'policy', pattern: /\b(policy|standard|guideline|rule)\b/i },
  { label: 'trade-off', pattern: /\b(trade-?off|instead of|because of|reason)\b/i },
  { label: 'rollback', pattern: /\b(rollback|rolled back|reverted|deprecated)\b/i },
  { label: 'korean decision wording', pattern: /(결정|합의|승인|보류|정책|방침|대신|전환)/ },
];

const STOP_WORDS = new Set([
  'the',
  'and',
  'for',
  'with',
  'that',
  'this',
  'from',
  'into',
  'about',
  'what',
  'when',
  'where',
  'why',
  'how',
  'were',
  'was',
  'are',
  'our',
  'you',
  'your',
  'we',
  'did',
  'us',
]);

/**
 * Words that describe the *process* of shipping rather than the subject of a
 * decision. A Confluence ADR is titled after the subject (`billing`, `rollback`,
 * `invoice`), so leaving these in a search topic only dilutes the query.
 */
const TOPIC_NOISE = new Set([
  'release',
  'releases',
  'task',
  'tasks',
  'story',
  'stories',
  'bug',
  'bugs',
  'fix',
  'fixes',
  'fixed',
  'update',
  'updates',
  'add',
  'adds',
  'added',
  'support',
  'chore',
  'feature',
  'features',
  'test',
  'tests',
  'docs',
  'doc',
  'document',
  'documents',
  'ci',
  'ui',
  'ux',
  'work',
  'issue',
  'issues',
  'show',
  'instrument',
  'ship',
  'ships',
  'service',
  'services',
  'system',
  'systems',
  'team',
  'teams',
  'user',
  'users',
  'data',
  'app',
  'apps',
  'code',
  'component',
  'components',
  'module',
  'modules',
  'page',
  'pages',
  'item',
  'items',
  'out',
  'per',
  'via',
  'one',
  'also',
  'only',
  'into',
  'over',
  'after',
  'before',
  'about',
  'from',
  'than',
  'then',
  'them',
  'they',
  'their',
  'there',
  'here',
  'more',
  'most',
  'less',
  'some',
  'such',
  'other',
  'each',
  'every',
  'same',
  'both',
  'very',
  'just',
  'even',
  'still',
  'again',
  'while',
  'during',
  'against',
  'between',
  'through',
  'within',
  'without',
  'along',
  'across',
  'behind',
  'below',
  'above',
  'blocker',
  'blockers',
  'overdue',
  'unassigned',
  'critical',
  'stale',
  'progress',
  'scope',
  'growth',
  'priority',
  'load',
  'risk',
  'score',
  'board',
  'sidebar',
  'gate',
  'runbook',
  'metrics',
  '릴리스',
  '작업',
  '이슈',
  '수정',
  '추가',
  '기능',
  '버그',
  '테스트',
]);

const RECENT_DAYS = 90;
const YEAR_DAYS = 365;
const DAY_MS = 86_400_000;
const MIN_RELEVANCE = 0.2;

export function tokenize(text: string): readonly string[] {
  return text
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((token) => token.length >= 2 && !STOP_WORDS.has(token));
}

const NON_ASCII = /[^\u0020-\u007e]/u;

/**
 * Extracts the words a decision page is likely titled or written with: domain
 * nouns from labels, components and issue summaries, without stop words,
 * process vocabulary, bare numbers or version strings.
 *
 * Confluence CQL `text ~ "..."` is a phrase match, so a topic assembled from
 * these words is only a starting point; callers retry with single keywords.
 */
export function topicKeywords(text: string): readonly string[] {
  return text
    .toLowerCase()
    .replace(/\b[a-z][a-z0-9_]{1,9}-\d+\b/gu, ' ')
    .split(/[^\p{L}\p{N}]+/u)
    .filter(
      (token) =>
        (token.length >= 3 || NON_ASCII.test(token)) &&
        !STOP_WORDS.has(token) &&
        !TOPIC_NOISE.has(token) &&
        !/^\d+(?:\.\d+)*$/u.test(token),
    );
}

function countOccurrences(haystack: string, needle: string): number {
  if (needle.length === 0) {
    return 0;
  }
  let count = 0;
  let index = haystack.indexOf(needle);
  while (index !== -1) {
    count += 1;
    index = haystack.indexOf(needle, index + needle.length);
  }
  return count;
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function round(value: number, digits: number): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function recencyBoost(lastUpdated: string, now: string): number {
  const updated = Date.parse(lastUpdated);
  const current = Date.parse(now);
  if (!Number.isFinite(updated) || !Number.isFinite(current)) {
    return 0;
  }
  const ageDays = (current - updated) / DAY_MS;
  if (ageDays <= RECENT_DAYS) {
    return 0.15;
  }
  if (ageDays <= YEAR_DAYS) {
    return 0.1;
  }
  return 0.02;
}

function sentences(bodyText: string): readonly string[] {
  return bodyText
    .split(/(?<=[.!?。])\s+|\n+/u)
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence.length > 0);
}

/**
 * The sentence that supports the decision, or an empty string when no sentence
 * mentions the topic or a decision marker. A page can still be decision evidence
 * through its title alone, and quoting an unrelated sentence would present text
 * as proof that does not carry the decision — the defect this replaces quoted a
 * macro's extension id from a page that had no prose at all.
 */
function bestQuote(tokens: readonly string[], bodyText: string): string {
  let best = '';
  let bestScore = 0;
  for (const sentence of sentences(bodyText)) {
    const lower = sentence.toLowerCase();
    const tokenHits = tokens.reduce((sum, token) => sum + (lower.includes(token) ? 1 : 0), 0);
    const markerHit = DECISION_MARKERS.some((marker) => marker.pattern.test(sentence)) ? 1 : 0;
    const score = tokenHits * 2 + markerHit;
    if (score > bestScore) {
      bestScore = score;
      best = sentence;
    }
  }
  return best.slice(0, 1200);
}

function matchedSignals(tokens: readonly string[], page: PageSignal): readonly string[] {
  const body = page.bodyText.toLowerCase();
  const title = page.title.toLowerCase();
  const signals: string[] = [];
  for (const token of tokens) {
    if (title.includes(token)) {
      signals.push(`title:${token}`);
    } else if (body.includes(token)) {
      signals.push(`body:${token}`);
    }
  }
  for (const marker of DECISION_MARKERS) {
    if (marker.pattern.test(page.title) || marker.pattern.test(page.bodyText)) {
      signals.push(`marker:${marker.label}`);
    }
  }
  return signals.slice(0, 20);
}

export interface RankOptions {
  readonly maxPages: number;
  readonly now: string;
}

export function rankDecisionPages(
  topic: string,
  pages: readonly PageSignal[],
  options: RankOptions,
): readonly DecisionEvidence[] {
  const tokens = tokenize(topic);
  const scored = pages.map((page): DecisionEvidence => {
    const titleLower = page.title.toLowerCase();
    const bodyLower = page.bodyText.toLowerCase();
    const titleHits = tokens.filter((token) => titleLower.includes(token)).length;
    const bodyHits = tokens.filter((token) => countOccurrences(bodyLower, token) > 0).length;
    const markerBoost = DECISION_MARKERS.some(
      (marker) => marker.pattern.test(page.title) || marker.pattern.test(page.bodyText),
    )
      ? 0.25
      : 0;
    const titleBoost = tokens.length === 0 ? 0 : clamp01(titleHits / tokens.length) * 0.3;
    const bodyBoost = tokens.length === 0 ? 0 : clamp01(bodyHits / tokens.length) * 0.2;
    const relevance = round(clamp01(titleBoost + bodyBoost + markerBoost + recencyBoost(page.lastUpdated, options.now)), 2);
    const quote = bestQuote(tokens, page.bodyText);
    const evidence: DecisionEvidence = {
      pageId: page.id,
      title: page.title,
      spaceKey: page.spaceKey,
      url: page.url,
      lastUpdated: page.lastUpdated,
      quote,
      relevance,
      matchedSignals: matchedSignals(tokens, page),
      ...(page.lastUpdatedBy === null ? {} : { lastUpdatedBy: page.lastUpdatedBy }),
    };
    return evidence;
  });

  return scored
    .filter((candidate) => candidate.relevance >= MIN_RELEVANCE)
    .sort((left, right) => {
      if (right.relevance !== left.relevance) {
        return right.relevance - left.relevance;
      }
      return Date.parse(right.lastUpdated) - Date.parse(left.lastUpdated);
    })
    .slice(0, options.maxPages);
}
