import { describe, expect, it } from 'vitest';
import { scoreRelease, type IssueSignal, type ReleaseSignals } from '../src/domain/risk';

const NOW = '2026-12-11T00:00:00.000Z';

function issue(overrides: Partial<IssueSignal> = {}): IssueSignal {
  return {
    key: 'SHIP-1',
    summary: 'Sample issue',
    status: 'In Progress',
    statusCategory: 'in-progress',
    priority: 'medium',
    issueType: 'Task',
    isBlocker: false,
    assigneeId: 'acc-1',
    dueDate: null,
    updatedAt: NOW,
    url: 'https://example.atlassian.net/browse/SHIP-1',
    ...overrides,
  };
}

function signals(issues: readonly IssueSignal[], overrides: Partial<ReleaseSignals['version']> = {}): ReleaseSignals {
  return {
    issues,
    version: {
      released: false,
      startDate: null,
      releaseDate: null,
      baselineIssueCount: null,
      ...overrides,
    },
    now: NOW,
  };
}

describe('scoreRelease', () => {
  it('scores an empty release as low risk with no factors', () => {
    const result = scoreRelease(signals([]));
    expect(result.score).toBe(0);
    expect(result.level).toBe('low');
    expect(result.factors).toEqual([]);
    expect(result.verdict.startsWith('Ship')).toBe(true);
  });

  it('counts two blockers at full weight and escalates on a highest-priority blocker', () => {
    const result = scoreRelease(
      signals([
        issue({ key: 'SHIP-1', isBlocker: true, priority: 'highest' }),
        issue({ key: 'SHIP-2', isBlocker: true, statusCategory: 'todo' }),
      ]),
    );
    const blocker = result.factors.find((factor) => factor.code === 'unresolved-blocker');
    expect(blocker?.contribution).toBe(34);
    expect(result.level).toBe('high');
    expect(result.blockerKeys).toEqual(['SHIP-1', 'SHIP-2']);
    expect(result.verdict).toContain('go/no-go');
  });

  it('saturates the overdue ratio at half of the open issues', () => {
    const result = scoreRelease(
      signals([
        issue({ key: 'SHIP-1', dueDate: '2026-12-01' }),
        issue({ key: 'SHIP-2', dueDate: '2026-12-02' }),
        issue({ key: 'SHIP-3' }),
        issue({ key: 'SHIP-4' }),
      ]),
    );
    const overdue = result.factors.find((factor) => factor.code === 'overdue-issue');
    expect(overdue?.contribution).toBe(20);
    expect(result.totals).toMatchObject({ total: 4, done: 0, overdue: 2, unassigned: 0 });
    expect(result.score).toBe(20);
    expect(result.level).toBe('low');
  });

  it('ignores done issues for overdue and blocker counts', () => {
    const result = scoreRelease(
      signals([
        issue({ key: 'SHIP-1', status: 'Done', statusCategory: 'done', dueDate: '2026-01-01' }),
        issue({ key: 'SHIP-2', status: 'Done', statusCategory: 'done', isBlocker: true }),
      ]),
    );
    expect(result.totals).toMatchObject({ total: 2, done: 2, blocked: 0, overdue: 0 });
    expect(result.score).toBe(0);
  });

  it('adds the unassigned, bug-load and stale factors', () => {
    const result = scoreRelease(
      signals([
        issue({ key: 'SHIP-1', assigneeId: null, priority: 'high' }),
        issue({ key: 'SHIP-2', assigneeId: null, priority: 'highest' }),
        issue({ key: 'SHIP-3', assigneeId: null, priority: 'high' }),
        issue({ key: 'SHIP-4', issueType: 'Bug', priority: 'high' }),
        issue({ key: 'SHIP-5', issueType: 'Bug', priority: 'highest' }),
        issue({ key: 'SHIP-6', updatedAt: '2026-11-01T00:00:00.000Z' }),
        issue({ key: 'SHIP-7', updatedAt: '2026-11-02T00:00:00.000Z' }),
      ]),
    );
    const codes = result.factors.map((factor) => factor.code);
    expect(codes).toContain('unassigned-critical-work');
    expect(codes).toContain('high-priority-bug-load');
    expect(codes).toContain('stale-in-progress');
    const unassigned = result.factors.find((factor) => factor.code === 'unassigned-critical-work');
    expect(unassigned?.contribution).toBe(14);
  });

  it('detects scope growth against the version start count', () => {
    const result = scoreRelease(
      signals([issue({ key: 'A' }), issue({ key: 'B' }), issue({ key: 'C' })], { baselineIssueCount: 2 }),
    );
    const growth = result.factors.find((factor) => factor.code === 'scope-growth');
    expect(growth?.contribution).toBe(9);
    expect(growth?.summary).toContain('1 issue');
  });

  it('is deterministic for identical input', () => {
    const input = signals([issue({ key: 'SHIP-1', isBlocker: true })]);
    expect(scoreRelease(input)).toEqual(scoreRelease(input));
  });
});
