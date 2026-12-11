import { z } from 'zod';
import { GatewayError, toToolError } from '../domain/errors';
import type { IssueSignal } from '../domain/risk';
import {
  ConfidenceAreaResultSchema,
  FindOwnerInputSchema,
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
import { releaseConfidenceDeps, type ReleaseConfidenceDeps } from './deps';

/** Forge Bridge owns the outer request. The app validates the payload. */
const BridgeRequestSchema = z.object({ payload: z.unknown() }).loose();
const DECISION_FACTOR_LIMIT = 3;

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

export function deriveDecisionTopic(report: ReleaseRiskReport): string {
  const schema = TraceDecisionInputSchema.shape.topic;
  const factors = rankedFactors(report).slice(0, DECISION_FACTOR_LIMIT).map((factor) => factor.code.replaceAll('-', ' '));
  const words = [report.versionName.trim(), ...factors].join(' ').trim();
  const topic = words.length < (schema.minLength ?? 0) ? `${words} release` : words;
  return trimToLength(topic, schema.maxLength);
}

export function deriveOwnerAreas(report: ReleaseRiskReport | null, issues: readonly IssueSignal[]): string[] {
  const factors = rankedFactors(report);
  const issuesByKey = new Map(issues.map((issue) => [issue.key, issue]));
  const prioritizedKeys = new Set(factors.flatMap((factor) => factor.evidence.map((item) => item.id)));
  const issueKeys = new Set([...prioritizedKeys, ...issuesByKey.keys()]);
  const orderedIssues = [...issueKeys].flatMap((key) => issuesByKey.get(key) ?? []);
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
  makeDeps: ReleaseConfidenceDeps['traceDecision'],
): Promise<ReleaseConfidence['decisionEvidence']> {
  try {
    const result = await traceDecision(
      { topic: deriveDecisionTopic(report), maxPages: RELEASE_CONFIDENCE_LIMITS.decisionPages },
      makeDeps(),
    );
    return result.status === 'error'
      ? sectionError(result.error)
      : validateSection(ReleaseConfidenceSchema.shape.decisionEvidence, result);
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
      ? loadDecisionEvidence(risk.report, deps.traceDecision)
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

export async function handlePanelRequest(request: unknown): Promise<PanelReport> {
  return (await loadPanelRisk(request, releaseConfidenceDeps)).risk;
}

export async function handleMacroRequest(request: unknown): Promise<PanelReport> {
  return (await loadMacroRisk(request, releaseConfidenceDeps)).risk;
}

export async function handlePanelConfidenceRequest(
  request: unknown,
  deps: ReleaseConfidenceDeps = releaseConfidenceDeps,
): Promise<ReleaseConfidence> {
  return await assembleConfidence(await loadPanelRisk(request, deps), deps);
}

export async function handleMacroConfidenceRequest(
  request: unknown,
  deps: ReleaseConfidenceDeps = releaseConfidenceDeps,
): Promise<ReleaseConfidence> {
  return await assembleConfidence(await loadMacroRisk(request, deps), deps);
}
