import { describe, expect, it } from 'vitest';
import { rankDecisionPages, tokenize, topicKeywords, type PageSignal } from '../src/domain/decision';

const NOW = '2026-12-11T00:00:00.000Z';

function page(overrides: Partial<PageSignal> = {}): PageSignal {
  return {
    id: '1001',
    title: 'Billing service overview',
    spaceKey: 'ENG',
    url: 'https://example.atlassian.net/wiki/spaces/ENG/pages/1001',
    lastUpdated: '2026-11-01T00:00:00.000Z',
    lastUpdatedBy: 'Mingyun Chae',
    bodyText: 'The billing service charges customers monthly.',
    ...overrides,
  };
}

describe('tokenize', () => {
  it('drops stop words and short tokens', () => {
    expect(tokenize('Why did we change the rollback policy?')).toEqual(['change', 'rollback', 'policy']);
  });

  it('keeps Korean tokens', () => {
    expect(tokenize('결제 롤백 정책')).toEqual(['결제', '롤백', '정책']);
  });
});

describe('topicKeywords', () => {
  it('keeps domain nouns and drops process words, numbers and version strings', () => {
    expect(topicKeywords('SHIP-1 Payment retry loop drops invoices when the billing service times out')).toEqual([
      'payment',
      'retry',
      'loop',
      'drops',
      'invoices',
      'billing',
      'times',
    ]);
    expect(topicKeywords('1.0.0 release-blocker overdue issue')).toEqual([]);
  });

  it('normalises case and keeps Korean subjects', () => {
    expect(topicKeywords('Billing BILLING 결제 롤백')).toEqual(['billing', 'billing', '결제', '롤백']);
  });
});

describe('rankDecisionPages', () => {
  it('ranks the page that records the decision above a generic page', () => {
    const generic = page({ id: '1', title: 'Billing overview', bodyText: 'Billing is described here.' });
    const decision = page({
      id: '2',
      title: 'ADR-14 rollback policy',
      bodyText:
        'During the incident review we decided to roll back the billing release automatically. The team agreed on a 5 percent canary.',
      lastUpdated: '2026-12-01T00:00:00.000Z',
    });

    const result = rankDecisionPages('rollback policy', [generic, decision], { maxPages: 5, now: NOW });

    expect(result).toHaveLength(1);
    expect(result[0]?.pageId).toBe('2');
    expect(result[0]?.quote).toContain('decided to roll back');
    expect(result[0]?.matchedSignals.some((signal) => signal.startsWith('marker:'))).toBe(true);
    expect(result[0]?.relevance).toBeGreaterThan(0.5);
  });

  it('drops candidates below the relevance floor', () => {
    const unrelated = page({ title: 'Office plants', bodyText: 'We water the plants on Fridays.' });
    const result = rankDecisionPages('rollback policy', [unrelated], { maxPages: 5, now: NOW });
    expect(result).toEqual([]);
  });

  it('respects maxPages and orders ties by recency', () => {
    const older = page({ id: 'old', title: 'Release decision log', bodyText: 'We decided to ship the release.', lastUpdated: '2025-01-01T00:00:00.000Z' });
    const newer = page({ id: 'new', title: 'Release decision log', bodyText: 'We decided to ship the release.', lastUpdated: '2026-12-05T00:00:00.000Z' });

    const result = rankDecisionPages('release decision', [older, newer], { maxPages: 1, now: NOW });

    expect(result).toHaveLength(1);
    expect(result[0]?.pageId).toBe('new');
  });

  it('leaves the quote empty instead of quoting an unrelated sentence', () => {
    const decisionInTitleOnly = page({
      title: 'ADR-14 rollback policy',
      bodyText: 'The team meets on Tuesdays. Lunch is at noon.',
      lastUpdated: '2026-12-01T00:00:00.000Z',
    });

    const result = rankDecisionPages('rollback policy', [decisionInTitleOnly], { maxPages: 3, now: NOW });

    expect(result).toHaveLength(1);
    expect(result[0]?.quote).toBe('');
    expect(result[0]?.title).toBe('ADR-14 rollback policy');
  });

  it('finds Korean decision wording', () => {
    const korean = page({
      title: '결제 롤백 정책',
      bodyText: '장애 대응 회의에서 결제 릴리스를 자동으로 롤백하기로 결정했습니다. 담당자는 김민수입니다.',
    });
    const result = rankDecisionPages('롤백 정책', [korean], { maxPages: 3, now: NOW });
    expect(result).toHaveLength(1);
    expect(result[0]?.quote).toContain('결정했습니다');
  });
});
