import {
  GetReleaseRiskInputSchema,
  ReleaseRiskResultSchema,
  type ReleaseRiskResult,
} from '../shared/contracts';
import { scoreRelease, type IssueSignal } from '../domain/risk';
import { toToolError } from '../domain/errors';
import type { JiraGateway } from '../services/jira';
import { parseOrError } from './validation';

export interface GetReleaseRiskDeps {
  readonly jira: JiraGateway;
  readonly now: () => Date;
}

/**
 * `get-release-risk` — the report a release manager, Rovo agent or external MCP
 * client receives. Pure scoring lives in `domain/risk`; this function only
 * fetches, maps evidence, and states what the data cannot prove.
 */
export async function getReleaseRisk(rawInput: unknown, deps: GetReleaseRiskDeps): Promise<ReleaseRiskResult> {
  return (await getReleaseRiskWithIssues(rawInput, deps)).risk;
}

/** Reuse the scored Jira snapshot for the UI's owner-area lookups. */
export async function getReleaseRiskWithIssues(
  rawInput: unknown,
  deps: GetReleaseRiskDeps,
): Promise<{ readonly risk: ReleaseRiskResult; readonly issues: readonly IssueSignal[] }> {
  const parsed = parseOrError(GetReleaseRiskInputSchema, rawInput);
  if (!parsed.ok) {
    return { risk: { status: 'error', error: parsed.error }, issues: [] };
  }
  const input = parsed.value;
  let issues: readonly IssueSignal[] = [];

  try {
    const snapshot = await deps.jira.loadRelease({
      projectKey: input.projectKey,
      versionName: input.versionName,
    });
    issues = snapshot.issues;

    const now = deps.now().toISOString();
    const score = scoreRelease({ issues: snapshot.issues, version: snapshot.version, now });
    const byKey = new Map<string, IssueSignal>(snapshot.issues.map((issue) => [issue.key, issue]));

    const factors = score.factors.map((factor) => ({
      code: factor.code,
      weight: factor.weight,
      contribution: factor.contribution,
      summary: factor.summary,
      evidence: factor.relatedIssueKeys
        .map((key) => byKey.get(key))
        .filter((issue): issue is IssueSignal => issue !== undefined)
        .slice(0, 20)
        .map((issue) => ({
          kind: 'jira-issue' as const,
          id: issue.key,
          title: `${issue.key} ${issue.summary}`.slice(0, 300),
          url: issue.url,
        })),
    }));

    const blockers = snapshot.issues
      .filter((issue) => score.blockerKeys.includes(issue.key))
      .slice(0, 50)
      .map((issue) => ({
        key: issue.key,
        summary: issue.summary.slice(0, 500),
        status: issue.status,
        ...(issue.priority === 'none' ? {} : { priority: issue.priority }),
        blocksRelease: issue.isBlocker,
        url: issue.url,
      }));

    const limitations: string[] = [];
    if (snapshot.truncated) {
      limitations.push('Issue list was truncated at 200 issues; totals cover the first 200 only.');
    }
    if (snapshot.version.baselineIssueCount === null) {
      limitations.push('Scope growth was not evaluated: the version has no start date to compare against.');
    }
    if (snapshot.version.released) {
      limitations.push('This version is already released; the score is retrospective.');
    }
    if (snapshot.issues.length === 0) {
      limitations.push('No issue in this project carries the version as fixVersion.');
    }

    const validated = ReleaseRiskResultSchema.safeParse({
      status: 'ok',
      report: {
        projectKey: input.projectKey,
        versionName: input.versionName,
        releaseId: snapshot.version.id,
        released: snapshot.version.released,
        score: score.score,
        level: score.level,
        verdict: score.verdict,
        factors,
        blockers,
        totals: score.totals,
        generatedAt: now,
        limitations,
      },
    });

    if (!validated.success) {
      const issue = validated.error.issues[0];
      return {
        risk: {
          status: 'error',
          error: {
            code: 'upstream-failure',
            message: `Report failed its own contract: ${issue === undefined ? 'unknown mismatch' : `${issue.path.join('.')} ${issue.message}`}`,
            retryable: false,
          },
        },
        issues,
      };
    }
    return { risk: validated.data, issues };
  } catch (error) {
    return { risk: { status: 'error', error: toToolError(error) }, issues };
  }
}
