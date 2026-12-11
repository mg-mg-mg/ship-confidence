import type {
  DecisionTraceResult,
  OwnershipResult,
  ReleaseRiskResult,
} from '../shared/contracts';
import { findOwner } from '../tools/find-owner';
import { getReleaseRisk } from '../tools/get-release-risk';
import { traceDecision } from '../tools/trace-decision';
import { findOwnerDeps, releaseRiskDeps, traceDecisionDeps } from './deps';

/** Payload of a Rovo action / MCP tool invocation; inputs are validated downstream. */
export interface ForgeActionEvent {
  readonly payload?: unknown;
  readonly context?: {
    readonly cloudId?: string;
    readonly accountId?: string;
  };
}

export async function releaseRiskAction(event: ForgeActionEvent): Promise<ReleaseRiskResult> {
  return await getReleaseRisk(event.payload, releaseRiskDeps());
}

export async function traceDecisionAction(event: ForgeActionEvent): Promise<DecisionTraceResult> {
  return await traceDecision(event.payload, traceDecisionDeps());
}

export async function findOwnerAction(event: ForgeActionEvent): Promise<OwnershipResult> {
  return await findOwner(event.payload, findOwnerDeps());
}
