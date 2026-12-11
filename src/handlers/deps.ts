import { loadConfig } from '../config';
import { createConfluenceGateway } from '../services/confluence';
import { createJiraGateway } from '../services/jira';
import { createJiraOwnershipGateway } from '../services/jira-ownership';
import type { FindOwnerDeps } from '../tools/find-owner';
import type { GetReleaseRiskDeps } from '../tools/get-release-risk';
import type { TraceDecisionDeps } from '../tools/trace-decision';

type Env = Readonly<Record<string, string | undefined>>;

export function releaseRiskDeps(env: Env = process.env, siteUrl?: string): GetReleaseRiskDeps {
  const config = loadConfig(env, siteUrl);
  return {
    jira: createJiraGateway(config.siteUrl),
    now: () => new Date(),
  };
}

export function traceDecisionDeps(env: Env = process.env, siteUrl?: string): TraceDecisionDeps {
  const config = loadConfig(env, siteUrl);
  return {
    confluence: createConfluenceGateway(config.siteUrl),
    now: () => new Date(),
  };
}

export function findOwnerDeps(env: Env = process.env, siteUrl?: string): FindOwnerDeps {
  const config = loadConfig(env, siteUrl);
  return {
    owners: createJiraOwnershipGateway(config.siteUrl),
    now: () => new Date(),
  };
}

export interface ReleaseConfidenceDeps {
  readonly releaseRisk: () => GetReleaseRiskDeps;
  readonly traceDecision: () => TraceDecisionDeps;
  readonly findOwner: () => FindOwnerDeps;
  readonly defaultProjectKey: () => string;
}

export function createReleaseConfidenceDeps(siteUrl?: string): ReleaseConfidenceDeps {
  return {
    releaseRisk: () => releaseRiskDeps(process.env, siteUrl),
    traceDecision: () => traceDecisionDeps(process.env, siteUrl),
    findOwner: () => findOwnerDeps(process.env, siteUrl),
    defaultProjectKey: () => loadConfig().projectKey,
  };
}
