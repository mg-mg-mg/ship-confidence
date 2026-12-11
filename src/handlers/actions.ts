import { SiteUrlSchema, type DecisionTraceResult, type OwnershipResult, type ReleaseRiskResult } from '../shared/contracts';
import { currentSiteUrl } from '../services/site';
import { findOwner } from '../tools/find-owner';
import { getReleaseRisk } from '../tools/get-release-risk';
import { traceDecision } from '../tools/trace-decision';
import { findOwnerDeps, releaseRiskDeps, traceDecisionDeps } from './deps';

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/**
 * Inputs of a Rovo action / MCP tool invocation.
 *
 * Forge passes the action's `inputs` at the top level of the payload and adds a
 * `context` object beside them, so a `get-release-risk` call arrives as
 * `{ projectKey, versionName, context }` — not as `{ payload: { ... } }`. Only
 * `context` is dropped here; every input is validated by the tool's own contract.
 * An MCP `tools/call` request that reaches the function as `{ name, arguments }`
 * is unwrapped to its `arguments` object.
 */
export function actionInputs(payload: unknown): unknown {
  if (!isRecord(payload)) {
    return payload;
  }
  const inputs: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(payload)) {
    if (key !== 'context') {
      inputs[key] = value;
    }
  }
  const keys = Object.keys(inputs);
  if (keys.length === 2 && keys.includes('name') && keys.includes('arguments') && isRecord(inputs['arguments'])) {
    return inputs['arguments'];
  }
  return inputs;
}

/**
 * Site URL of the invoking context, when Forge supplies one.
 *
 * Action and MCP payloads carry `context.siteUrl` in product views and
 * `context.jira.url` / `context.confluence.url` elsewhere; the origin of either is
 * the site that evidence links must point at, instead of the placeholder or the
 * `api.atlassian.com` gateway host.
 */
export function actionSiteUrl(payload: unknown): string | undefined {
  if (!isRecord(payload) || !isRecord(payload['context'])) {
    return undefined;
  }
  const context = payload['context'];
  const candidates: unknown[] = [
    context['siteUrl'],
    isRecord(context['jira']) ? context['jira']['url'] : undefined,
    isRecord(context['confluence']) ? context['confluence']['url'] : undefined,
  ];
  for (const candidate of candidates) {
    if (typeof candidate !== 'string' || candidate.length === 0) {
      continue;
    }
    try {
      const parsed = SiteUrlSchema.safeParse(new URL(candidate).origin);
      if (parsed.success) {
        return parsed.data;
      }
    } catch {
      continue;
    }
  }
  return undefined;
}

/** Site URL of the invocation: the context first, then Jira's own server info. */
async function siteUrlFor(payload: unknown): Promise<string | undefined> {
  const fromContext = actionSiteUrl(payload);
  return fromContext ?? (await currentSiteUrl());
}

export async function releaseRiskAction(payload: unknown): Promise<ReleaseRiskResult> {
  return await getReleaseRisk(actionInputs(payload), releaseRiskDeps(process.env, await siteUrlFor(payload)));
}

export async function traceDecisionAction(payload: unknown): Promise<DecisionTraceResult> {
  return await traceDecision(actionInputs(payload), traceDecisionDeps(process.env, await siteUrlFor(payload)));
}

export async function findOwnerAction(payload: unknown): Promise<OwnershipResult> {
  return await findOwner(actionInputs(payload), findOwnerDeps(process.env, await siteUrlFor(payload)));
}
