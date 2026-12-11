import type { ReleaseTotals, RiskFactorCode, RiskLevel } from '../shared/contracts';

/**
 * Deterministic release-risk scoring.
 *
 * The rules are intentionally rule-based (no LLM): Forge gives no LLM credits,
 * and judges can re-run the same numbers. Each factor has a maximum weight; the
 * intensity in [0,1] says how much of that weight today's data earns.
 */

export type StatusCategory = 'todo' | 'in-progress' | 'done';
export type Priority = 'highest' | 'high' | 'medium' | 'low' | 'lowest' | 'none';

export interface IssueSignal {
  readonly key: string;
  readonly summary: string;
  readonly status: string;
  readonly statusCategory: StatusCategory;
  readonly priority: Priority;
  readonly issueType: string;
  readonly isBlocker: boolean;
  readonly assigneeId: string | null;
  readonly dueDate: string | null;
  readonly updatedAt: string;
  readonly url: string;
  readonly components?: readonly string[];
  readonly labels?: readonly string[];
}

export interface VersionSignal {
  readonly released: boolean;
  readonly startDate: string | null;
  readonly releaseDate: string | null;
  /** Issue count when the version started, used to detect scope growth. */
  readonly baselineIssueCount: number | null;
}

export interface ReleaseSignals {
  readonly issues: readonly IssueSignal[];
  readonly version: VersionSignal;
  /** ISO instant used for every "is it overdue / stale" decision. */
  readonly now: string;
}

export interface RiskFactorDraft {
  readonly code: RiskFactorCode;
  readonly weight: number;
  readonly contribution: number;
  readonly summary: string;
  readonly relatedIssueKeys: readonly string[];
}

export interface ReleaseScore {
  readonly score: number;
  readonly level: RiskLevel;
  readonly verdict: string;
  readonly totals: ReleaseTotals;
  readonly factors: readonly RiskFactorDraft[];
  readonly blockerKeys: readonly string[];
}

export const RISK_WEIGHTS = {
  'unresolved-blocker': 0.34,
  'overdue-issue': 0.2,
  'unassigned-critical-work': 0.14,
  'high-priority-bug-load': 0.14,
  'stale-in-progress': 0.09,
  'scope-growth': 0.09,
} as const satisfies Record<RiskFactorCode, number>;

const DAY_MS = 86_400_000;
const STALE_AFTER_DAYS = 7;

function clamp01(value: number): number {
  if (Number.isNaN(value)) {
    return 0;
  }
  return Math.min(1, Math.max(0, value));
}

function ratio(numerator: number, denominator: number): number {
  return denominator <= 0 ? 0 : numerator / denominator;
}

function roundOne(value: number): number {
  return Math.round(value * 10) / 10;
}

function isCriticalPriority(priority: Priority): boolean {
  return priority === 'highest' || priority === 'high';
}

function isBug(issue: IssueSignal): boolean {
  return issue.issueType.toLowerCase() === 'bug';
}

function isOverdue(issue: IssueSignal, now: string): boolean {
  if (issue.dueDate === null || issue.statusCategory === 'done') {
    return false;
  }
  const due = Date.parse(issue.dueDate);
  return Number.isFinite(due) && due < Date.parse(now);
}

function isStale(issue: IssueSignal, now: string): boolean {
  if (issue.statusCategory !== 'in-progress') {
    return false;
  }
  const updated = Date.parse(issue.updatedAt);
  if (!Number.isFinite(updated)) {
    return false;
  }
  return Date.parse(now) - updated > STALE_AFTER_DAYS * DAY_MS;
}

function contribution(code: RiskFactorCode, intensity: number): number {
  return roundOne(RISK_WEIGHTS[code] * 100 * clamp01(intensity));
}

function levelFor(score: number, hasTopBlocker: boolean): RiskLevel {
  if (score >= 75) {
    return 'critical';
  }
  if (score >= 50) {
    return 'high';
  }
  if (hasTopBlocker) {
    return 'high';
  }
  if (score >= 25) {
    return 'medium';
  }
  return 'low';
}

const VERDICT_PREFIX: Readonly<Record<RiskLevel, string>> = {
  critical: 'Do not ship',
  high: 'Ship only with an explicit go/no-go decision',
  medium: 'Ship with a named owner for each open risk',
  low: 'Ship: no structural risk found',
};

function truncate(text: string, limit: number): string {
  return text.length <= limit ? text : `${text.slice(0, limit - 1)}…`;
}

export function scoreRelease(signals: ReleaseSignals): ReleaseScore {
  const { issues, version, now } = signals;
  const open = issues.filter((issue) => issue.statusCategory !== 'done');
  const blocked = open.filter((issue) => issue.isBlocker);
  const overdue = open.filter((issue) => isOverdue(issue, now));
  const unassigned = open.filter((issue) => issue.assigneeId === null);
  const criticalOpen = open.filter((issue) => isCriticalPriority(issue.priority));
  const unassignedCritical = criticalOpen.filter((issue) => issue.assigneeId === null);
  const highPriorityBugs = open.filter((issue) => isBug(issue) && isCriticalPriority(issue.priority));
  const staleInProgress = open.filter((issue) => isStale(issue, now));

  const totals: ReleaseTotals = {
    total: issues.length,
    done: issues.length - open.length,
    blocked: blocked.length,
    overdue: overdue.length,
    unassigned: unassigned.length,
  };

  const factors: RiskFactorDraft[] = [];

  if (blocked.length > 0) {
    factors.push({
      code: 'unresolved-blocker',
      weight: RISK_WEIGHTS['unresolved-blocker'],
      contribution: contribution('unresolved-blocker', blocked.length / 2),
      summary: `${blocked.length} unresolved release blocker(s): ${blocked
        .map((issue) => issue.key)
        .slice(0, 5)
        .join(', ')}`,
      relatedIssueKeys: blocked.map((issue) => issue.key),
    });
  }

  if (overdue.length > 0) {
    factors.push({
      code: 'overdue-issue',
      weight: RISK_WEIGHTS['overdue-issue'],
      contribution: contribution('overdue-issue', ratio(overdue.length, open.length) * 2),
      summary: `${overdue.length} overdue issue(s) out of ${open.length} open`,
      relatedIssueKeys: overdue.map((issue) => issue.key),
    });
  }

  if (unassignedCritical.length > 0) {
    factors.push({
      code: 'unassigned-critical-work',
      weight: RISK_WEIGHTS['unassigned-critical-work'],
      contribution: contribution('unassigned-critical-work', unassignedCritical.length / 3),
      summary: `${unassignedCritical.length} high-priority issue(s) without an assignee`,
      relatedIssueKeys: unassignedCritical.map((issue) => issue.key),
    });
  }

  if (highPriorityBugs.length > 0) {
    factors.push({
      code: 'high-priority-bug-load',
      weight: RISK_WEIGHTS['high-priority-bug-load'],
      contribution: contribution('high-priority-bug-load', ratio(highPriorityBugs.length, open.length) * 1.5),
      summary: `${highPriorityBugs.length} high-priority bug(s) still open`,
      relatedIssueKeys: highPriorityBugs.map((issue) => issue.key),
    });
  }

  if (staleInProgress.length > 0) {
    factors.push({
      code: 'stale-in-progress',
      weight: RISK_WEIGHTS['stale-in-progress'],
      contribution: contribution('stale-in-progress', staleInProgress.length / 4),
      summary: `${staleInProgress.length} issue(s) in progress without an update for ${STALE_AFTER_DAYS}+ days`,
      relatedIssueKeys: staleInProgress.map((issue) => issue.key),
    });
  }

  const baseline = version.baselineIssueCount;
  if (baseline !== null && baseline > 0 && issues.length > baseline) {
    const growth = issues.length - baseline;
    factors.push({
      code: 'scope-growth',
      weight: RISK_WEIGHTS['scope-growth'],
      contribution: contribution('scope-growth', ratio(growth, baseline) * 2),
      summary: `Scope grew by ${growth} issue(s) after the version started (${baseline} -> ${issues.length})`,
      relatedIssueKeys: [],
    });
  }

  const rawScore = factors.reduce((sum, factor) => sum + factor.contribution, 0);
  const score = clamp01(rawScore / 100) * 100;
  const roundedScore = roundOne(score);
  const hasTopBlocker = blocked.some((issue) => issue.priority === 'highest');
  const level = levelFor(roundedScore, hasTopBlocker);
  const factorText =
    factors.length === 0
      ? 'no contributing factors'
      : factors
          .map((factor) => factor.summary)
          .slice(0, 3)
          .join('; ');
  const verdict = truncate(`${VERDICT_PREFIX[level]}. Risk ${roundedScore}/100 (${level}): ${factorText}.`, 400);

  return {
    score: roundedScore,
    level,
    verdict,
    totals,
    factors,
    blockerKeys: blocked.map((issue) => issue.key),
  };
}
