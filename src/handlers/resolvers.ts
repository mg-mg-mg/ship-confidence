import { z } from 'zod';
import { topicKeywords } from '../domain/decision';
import { GatewayError, toToolError } from '../domain/errors';
import type { IssueSignal } from '../domain/risk';
import {
  ConfidenceAreaResultSchema,
  FindOwnerInputSchema,
  ForgeResolverSiteContextSchema,
  IssuePanelContextSchema,
  MacroContextSchema,
  ProjectKeySchema,
  RELEASE_CONFIDENCE_LIMITS,
  ReleaseConfidenceSchema,
  TraceDecisionInputSchema,
  type ConfidenceErrorResult,
  type OwnershipResult,
  type PanelReport,
  type ReleaseConfidence,
  type ReleaseRiskReport,
  type ToolError,
} from '../shared/contracts';
import { findOwner } from '../tools/find-owner';
import { getReleaseRiskWithIssues } from '../tools/get-release-risk';
import { traceDecision } from '../tools/trace-decision';
import { parseOrError } from '../tools/validation';
import { createReleaseConfidenceDeps, type ReleaseConfidenceDeps } from './deps';

/** Forge Bridge owns the outer request. The app validates the payload. */
const BridgeRequestSchema = z.object({ payload: z.unknown() }).loose();
const DECISION_TOPIC_KEYWORDS = 3;
const DECISION_FALLBACK_LIMIT = 3;
const DECISION_KEYWORD_WEIGHT = Object.freeze({ component: 2, label: 2, summary: 1 });

export interface DecisionTopicPlan {
  readonly primary: string;
  readonly fallbacks: readonly string[];
}

type RiskWithIssues = Awaited<ReturnType<typeof getReleaseRiskWithIssues>>;

function failedRisk(error: ToolError): RiskWithIssues {
  return { risk: { status: 'error', error }, issues: [] };
}

async function loadRisk(
  projectKey: string,
  selectedVersion: string | undefined,
  makeDeps: ReleaseConfidenceDeps['releaseRisk'],
): Promise<RiskWithIssues> {
  const key = parseOrError(ProjectKeySchema, projectKey);
  if (!key.ok) {
    return failedRisk(key.error);
  }

  try {
    const deps = makeDeps();
    const versionName = selectedVersion ?? (await deps.jira.findUnreleasedVersion(key.value));
    if (versionName === null) {
      throw new GatewayError('not-found', `Project ${key.value} has no unreleased version`);
    }
    return await getReleaseRiskWithIssues({ projectKey: key.value, versionName }, deps);
  } catch (error) {
    return failedRisk(toToolError(error));
  }
}

async function loadPanelRisk(request: unknown, deps: ReleaseConfidenceDeps): Promise<RiskWithIssues> {
  const bridge = parseOrError(BridgeRequestSchema, request);
  if (!bridge.ok) {
    return failedRisk(bridge.error);
  }
  const context = parseOrError(IssuePanelContextSchema, bridge.value.payload);
  if (!context.ok) {
    return failedRisk(context.error);
  }
  const { issueKey, versionName } = context.value;
  const separator = issueKey.indexOf('-');
  if (separator <= 0) {
    return failedRisk({ code: 'invalid-input', message: `Issue key "${issueKey}" has no project prefix`, retryable: false });
  }
  return await loadRisk(issueKey.slice(0, separator), versionName, deps.releaseRisk);
}

async function loadMacroRisk(request: unknown, deps: ReleaseConfidenceDeps): Promise<RiskWithIssues> {
  const bridge = parseOrError(BridgeRequestSchema, request);
  if (!bridge.ok) {
    return failedRisk(bridge.error);
  }
  const context = parseOrError(MacroContextSchema, bridge.value.payload ?? {});
  if (!context.ok) {
    return failedRisk(context.error);
  }
  try {
    return await loadRisk(context.value.projectKey ?? deps.defaultProjectKey(), context.value.versionName, deps.releaseRisk);
  } catch (error) {
    return failedRisk(toToolError(error));
  }
}

function rankedFactors(report: ReleaseRiskReport | null): ReleaseRiskReport['factors'] {
  return report?.factors.toSorted((left, right) => right.contribution - left.contribution) ?? [];
}

function trimToLength(value: string, limit: number | null): string {
  return value.trim().slice(0, limit ?? value.length).replace(/[\uD800-\uDBFF]$/u, '').trimEnd();
}

function orderedReleaseIssues(report: ReleaseRiskReport | null, issues: readonly IssueSignal[]): readonly IssueSignal[] {
  const issuesByKey = new Map(issues.map((issue) => [issue.key, issue]));
  const prioritizedKeys = new Set(rankedFactors(report).flatMap((factor) => factor.evidence.map((item) => item.id)));
  const issueKeys = new Set([...prioritizedKeys, ...issuesByKey.keys()]);
  return [...issueKeys].flatMap((key) => issuesByKey.get(key) ?? []);
}

interface KeywordScore {
  score: number;
  readonly firstSeen: number;
}

/**
 * The vocabulary a release itself uses: components and labels first, then the
 * words of the issue summaries, scored so that a term several issues share
 * outranks a one-off. Ordered most informative first, deterministic for tests.
 */
function releaseKeywords(report: ReleaseRiskReport | null, issues: readonly IssueSignal[]): readonly string[] {
  const scores = new Map<string, KeywordScore>();
  let nextIndex = 0;
  const add = (text: string, weight: number): void => {
    for (const keyword of topicKeywords(text)) {
      const current = scores.get(keyword);
      if (current === undefined) {
        scores.set(keyword, { score: weight, firstSeen: nextIndex });
        nextIndex += 1;
      } else {
        current.score += weight;
      }
    }
  };
  for (const issue of orderedReleaseIssues(report, issues)) {
    for (const component of issue.components ?? []) {
      add(component, DECISION_KEYWORD_WEIGHT.component);
    }
    for (const label of issue.labels ?? []) {
      add(label, DECISION_KEYWORD_WEIGHT.label);
    }
    add(issue.summary, DECISION_KEYWORD_WEIGHT.summary);
  }
  return [...scores.entries()]
    .sort(([, left], [, right]) => right.score - left.score || left.firstSeen - right.firstSeen)
    .map(([keyword]) => keyword);
}

function validTopic(value: string): string | null {
  const schema = TraceDecisionInputSchema.shape.topic;
  const topic = trimToLength(value, schema.maxLength);
  return schema.safeParse(topic).success ? topic : null;
}

/**
 * The primary topic names the decision subject in the release's own words, and
 * the fallbacks are the individual keywords. Confluence's `text ~ "..."` is a
 * phrase search, so a combined topic can miss a page that a single keyword
 * finds; the resolver retries in this order until a page ranks as a decision.
 */
export function deriveDecisionTopics(report: ReleaseRiskReport, issues: readonly IssueSignal[]): DecisionTopicPlan {
  const keywords = releaseKeywords(report, issues);
  const primary =
    validTopic(keywords.slice(0, DECISION_TOPIC_KEYWORDS).join(' ')) ??
    validTopic(report.versionName) ??
    validTopic(`${report.versionName} decision`) ??
    'release decision';
  const fallbacks: string[] = [];
  for (const keyword of keywords) {
    const topic = validTopic(keyword);
    if (topic !== null && topic !== primary && !fallbacks.includes(topic)) {
      fallbacks.push(topic);
    }
    if (fallbacks.length === DECISION_FALLBACK_LIMIT) {
      break;
    }
  }
  return { primary, fallbacks };
}

export function deriveOwnerAreas(report: ReleaseRiskReport | null, issues: readonly IssueSignal[]): string[] {
  const factors = rankedFactors(report);
  const orderedIssues = orderedReleaseIssues(report, issues);
  const areas = new Map<string, string>();
  const schema = FindOwnerInputSchema.shape.area;
  for (const value of [...orderedIssues.flatMap((issue) => issue.components ?? []), ...orderedIssues.flatMap((issue) => issue.labels ?? [])]) {
    const area = trimToLength(value, schema.maxLength);
    if (schema.safeParse(area).success && !areas.has(area.toLowerCase())) {
      areas.set(area.toLowerCase(), area);
      if (areas.size === RELEASE_CONFIDENCE_LIMITS.ownerAreas) {
        break;
      }
    }
  }
  if (areas.size > 0) {
    return [...areas.values()];
  }
  return [...new Set(factors.map((factor) => factor.code))].slice(0, RELEASE_CONFIDENCE_LIMITS.ownerAreas);
}

function sectionError(error: ToolError): ConfidenceErrorResult {
  return {
    status: 'error',
    error: {
      ...error,
      message: trimToLength(error.message, RELEASE_CONFIDENCE_LIMITS.errorMessageLength) || 'Unknown failure',
    },
  };
}

function validateSection<Result>(schema: z.ZodType<Result>, value: unknown): Result | ConfidenceErrorResult {
  const parsed = schema.safeParse(value);
  return parsed.success
    ? parsed.data
    : sectionError({ code: 'upstream-failure', message: 'The result could not be read in the release confidence view.', retryable: false });
}

async function loadDecisionEvidence(
  report: ReleaseRiskReport,
  issues: readonly IssueSignal[],
  makeDeps: ReleaseConfidenceDeps['traceDecision'],
): Promise<ReleaseConfidence['decisionEvidence']> {
  const plan = deriveDecisionTopics(report, issues);
  const topics = [plan.primary, ...plan.fallbacks];
  try {
    const deps = makeDeps();
    let empty: ReleaseConfidence['decisionEvidence'] | null = null;
    for (const topic of topics) {
      const result = await traceDecision(
        { topic, maxPages: RELEASE_CONFIDENCE_LIMITS.decisionPages },
        deps,
      );
      if (result.status === 'error') {
        return sectionError(result.error);
      }
      if (result.report.decisions.length > 0) {
        const limitations =
          topic === plan.primary
            ? result.report.limitations
            : [
                ...result.report.limitations,
                `The combined topic "${plan.primary}" found no decision page, so the search was narrowed to "${topic}".`,
              ];
        return validateSection(ReleaseConfidenceSchema.shape.decisionEvidence, {
          status: 'ok',
          report: { ...result.report, limitations },
        });
      }
      empty ??= validateSection(ReleaseConfidenceSchema.shape.decisionEvidence, result);
    }
    if (empty !== null) {
      return empty;
    }
    return sectionError({
      code: 'not-found',
      message: 'No decision topic could be derived from this release.',
      retryable: false,
    });
  } catch (error) {
    return sectionError(toToolError(error));
  }
}

async function loadOwnerArea(area: string, makeDeps: ReleaseConfidenceDeps['findOwner']): Promise<OwnershipResult> {
  try {
    const result = await findOwner({ area, maxCandidates: RELEASE_CONFIDENCE_LIMITS.candidatesPerArea }, makeDeps());
    return result.status === 'error' ? sectionError(result.error) : validateSection(ConfidenceAreaResultSchema.shape.result, result);
  } catch (error) {
    return sectionError(toToolError(error));
  }
}

async function loadOwnerRecommendations(
  areas: readonly string[],
  makeDeps: ReleaseConfidenceDeps['findOwner'],
): Promise<ReleaseConfidence['ownerRecommendations']> {
  return {
    status: 'ok',
    areas: await Promise.all(areas.map(async (area) => ({ area, result: await loadOwnerArea(area, makeDeps) }))),
  };
}

async function assembleConfidence({ risk, issues }: RiskWithIssues, deps: ReleaseConfidenceDeps): Promise<ReleaseConfidence> {
  const report = risk.status === 'ok' ? risk.report : null;
  const areas = deriveOwnerAreas(report, issues);
  const [decisionEvidence, ownerRecommendations] = await Promise.all([
    risk.status === 'ok'
      ? loadDecisionEvidence(risk.report, issues, deps.traceDecision)
      : sectionError({ ...risk.error, message: 'Decision evidence requires a release risk report.' }),
    risk.status === 'error' && areas.length === 0
      ? sectionError({ ...risk.error, message: 'No release issue metadata is available to identify owner areas.' })
      : loadOwnerRecommendations(areas, deps.findOwner),
  ]);
  return {
    risk: risk.status === 'error' ? sectionError(risk.error) : validateSection(ReleaseConfidenceSchema.shape.risk, risk),
    decisionEvidence,
    ownerRecommendations,
  };
}

function requestDeps(request: unknown): ReleaseConfidenceDeps {
  const context = ForgeResolverSiteContextSchema.safeParse(request);
  return createReleaseConfidenceDeps(context.data?.context.siteUrl);
}

export async function handlePanelRequest(request: unknown): Promise<PanelReport> {
  return (await loadPanelRisk(request, requestDeps(request))).risk;
}

export async function handleMacroRequest(request: unknown): Promise<PanelReport> {
  return (await loadMacroRisk(request, requestDeps(request))).risk;
}

export async function handlePanelConfidenceRequest(
  request: unknown,
  deps: ReleaseConfidenceDeps = requestDeps(request),
): Promise<ReleaseConfidence> {
  return await assembleConfidence(await loadPanelRisk(request, deps), deps);
}

export async function handleMacroConfidenceRequest(
  request: unknown,
  deps: ReleaseConfidenceDeps = requestDeps(request),
): Promise<ReleaseConfidence> {
  return await assembleConfidence(await loadMacroRisk(request, deps), deps);
}
