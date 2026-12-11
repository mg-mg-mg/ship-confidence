import { z } from 'zod';

/**
 * Single source of truth for every boundary of the app:
 * Forge Bridge resolvers (UI <-> function), Rovo/MCP tool inputs and outputs,
 * and the shapes service adapters must return.
 *
 * Rules for this file:
 * - Only Zod schemas and types inferred from them. No hand-written duplicates.
 * - Nothing here imports Forge APIs, so it can be reused by UI, tests and docs.
 */

/* -------------------------------------------------------------------------- */
/* Primitives                                                                 */
/* -------------------------------------------------------------------------- */

export const RiskLevelSchema = z.enum(['low', 'medium', 'high', 'critical']);
export type RiskLevel = z.output<typeof RiskLevelSchema>;

export const EvidenceKindSchema = z.enum([
  'jira-issue',
  'confluence-page',
  'bitbucket-pull-request',
  'bitbucket-commit',
]);
export type EvidenceKind = z.output<typeof EvidenceKindSchema>;

export const EvidenceLinkSchema = z
  .object({
    kind: EvidenceKindSchema,
    /** Native identifier in the source product (issue key, page id, commit hash). */
    id: z.string().min(1).max(200),
    title: z.string().min(1).max(300),
    url: z.url(),
  })
  .strict();
export type EvidenceLink = z.output<typeof EvidenceLinkSchema>;

export const RiskFactorCodeSchema = z.enum([
  'unresolved-blocker',
  'overdue-issue',
  'unassigned-critical-work',
  'high-priority-bug-load',
  'stale-in-progress',
  'scope-growth',
]);
export type RiskFactorCode = z.output<typeof RiskFactorCodeSchema>;

export const ToolErrorCodeSchema = z.enum([
  'invalid-input',
  'permission-denied',
  'not-found',
  'upstream-failure',
  'rate-limited',
]);

export const ToolErrorSchema = z
  .object({
    code: ToolErrorCodeSchema,
    message: z.string().min(1),
    retryable: z.boolean(),
  })
  .strict();
export type ToolError = z.output<typeof ToolErrorSchema>;

/* -------------------------------------------------------------------------- */
/* Inputs                                                                     */
/* -------------------------------------------------------------------------- */

export const ProjectKeySchema = z
  .string()
  .regex(/^[A-Z][A-Z0-9_]{1,9}$/, 'Jira project key: uppercase letters, digits or _, 2-10 chars')
  .describe('Jira project key, for example SHIP');

export const VersionNameSchema = z
  .string()
  .min(1)
  .max(120)
  .describe('Jira version (release) name exactly as it appears in fixVersion, for example 2.4.0');

export const GetReleaseRiskInputSchema = z
  .object({
    projectKey: ProjectKeySchema,
    versionName: VersionNameSchema,
    includeDoneIssues: z
      .boolean()
      .default(false)
      .describe('Include already completed issues in the totals (default false)'),
  })
  .strict();
export type GetReleaseRiskInput = z.output<typeof GetReleaseRiskInputSchema>;

export const TraceDecisionInputSchema = z
  .object({
    topic: z
      .string()
      .min(3)
      .max(200)
      .describe('Subject to trace, for example "rollback policy for billing service"'),
    spaceKeys: z
      .string()
      .max(600)
      .optional()
      .describe('Comma-separated Confluence space keys to restrict the search (optional)')
      .transform((value) =>
        value === undefined || value.trim().length === 0
          ? []
          : value
              .split(',')
              .map((key) => key.trim())
              .filter((key) => key.length > 0),
      ),
    maxPages: z
      .number()
      .int()
      .min(1)
      .max(10)
      .default(5)
      .describe('How many candidate decision documents to return (1-10)'),
  })
  .strict();
export type TraceDecisionInput = z.output<typeof TraceDecisionInputSchema>;

export const FindOwnerInputSchema = z
  .object({
    area: z
      .string()
      .min(2)
      .max(200)
      .describe('Code area, component name or label, for example "billing/invoice"'),
    maxCandidates: z
      .number()
      .int()
      .min(1)
      .max(5)
      .default(3)
      .describe('How many owner candidates to return (1-5)'),
  })
  .strict();
export type FindOwnerInput = z.output<typeof FindOwnerInputSchema>;

/* -------------------------------------------------------------------------- */
/* Outputs                                                                    */
/* -------------------------------------------------------------------------- */

export const IssueRefSchema = z
  .object({
    key: z.string().min(1).max(60),
    summary: z.string().min(1).max(500),
    status: z.string().min(1).max(60),
    priority: z.string().min(1).max(60).optional(),
    /** Set when the issue blocks the release (blocker flag, label or link type). */
    blocksRelease: z.boolean(),
    url: z.url(),
  })
  .strict();
export type IssueRef = z.output<typeof IssueRefSchema>;

export const RiskFactorSchema = z
  .object({
    code: RiskFactorCodeSchema,
    /** How much this factor can add to the score at most (0-1). */
    weight: z.number().min(0).max(1),
    /** Points actually added by this factor (0-100). */
    contribution: z.number().min(0).max(100),
    summary: z.string().min(1).max(400),
    evidence: z.array(EvidenceLinkSchema).max(20),
  })
  .strict();
export type RiskFactor = z.output<typeof RiskFactorSchema>;

export const ReleaseTotalsSchema = z
  .object({
    total: z.number().int().min(0),
    done: z.number().int().min(0),
    blocked: z.number().int().min(0),
    overdue: z.number().int().min(0),
    unassigned: z.number().int().min(0),
  })
  .strict();
export type ReleaseTotals = z.output<typeof ReleaseTotalsSchema>;

export const ReleaseRiskReportSchema = z
  .object({
    projectKey: z.string().min(1),
    versionName: z.string().min(1),
    releaseId: z.string().min(1).optional(),
    released: z.boolean(),
    /** 0 = ship with confidence, 100 = do not ship. */
    score: z.number().min(0).max(100),
    level: RiskLevelSchema,
    /** One-line recommendation an agent can quote directly. */
    verdict: z.string().min(1).max(400),
    factors: z.array(RiskFactorSchema),
    blockers: z.array(IssueRefSchema).max(50),
    totals: ReleaseTotalsSchema,
    generatedAt: z.iso.datetime(),
    /** What the data cannot prove, stated instead of guessed. */
    limitations: z.array(z.string().min(1)).max(20),
  })
  .strict();
export type ReleaseRiskReport = z.output<typeof ReleaseRiskReportSchema>;

export const DecisionCandidateSchema = z
  .object({
    pageId: z.string().min(1),
    title: z.string().min(1).max(300),
    spaceKey: z.string().min(1).max(60),
    url: z.url(),
    lastUpdated: z.iso.datetime(),
    lastUpdatedBy: z.string().min(1).max(200).optional(),
    /**
     * Verbatim sentence(s) from the page body supporting the decision. Empty when
     * the page records the decision in its title but has no supporting prose.
     */
    quote: z.string().max(1200),
    /** 0-1; how strongly the page answers the topic. */
    relevance: z.number().min(0).max(1),
    matchedSignals: z.array(z.string().min(1)).max(20),
  })
  .strict();
export type DecisionCandidate = z.output<typeof DecisionCandidateSchema>;

export const DecisionTraceReportSchema = z
  .object({
    topic: z.string().min(1),
    decisions: z.array(DecisionCandidateSchema),
    searchedSpaces: z.array(z.string()),
    generatedAt: z.iso.datetime(),
    limitations: z.array(z.string().min(1)).max(20),
  })
  .strict();
export type DecisionTraceReport = z.output<typeof DecisionTraceReportSchema>;

export const OwnerCandidateSchema = z
  .object({
    displayName: z.string().min(1).max(200),
    accountId: z.string().min(1).max(200).optional(),
    /** 0-1 ownership confidence for the requested area. */
    score: z.number().min(0).max(1),
    commits: z.number().int().min(0),
    pullRequests: z.number().int().min(0),
    lastActiveAt: z.iso.datetime().optional(),
    evidence: z.array(EvidenceLinkSchema).max(10),
  })
  .strict();
export type OwnerCandidate = z.output<typeof OwnerCandidateSchema>;

export const OwnershipReportSchema = z
  .object({
    area: z.string().min(1),
    repository: z.string().min(1).optional(),
    candidates: z.array(OwnerCandidateSchema),
    generatedAt: z.iso.datetime(),
    limitations: z.array(z.string().min(1)).max(20),
  })
  .strict();
export type OwnershipReport = z.output<typeof OwnershipReportSchema>;

/* -------------------------------------------------------------------------- */
/* Tool contracts (Rovo actions + rovo:mcp tools + docs)                      */
/* -------------------------------------------------------------------------- */

export const McpToolContractSchema = z
  .object({
    /** Manifest action key; also the MCP tool name. */
    key: z.string().regex(/^[a-z0-9][a-z0-9-]{1,62}$/),
    name: z.string().min(1).max(60),
    actionVerb: z.enum(['GET', 'CREATE', 'UPDATE', 'DELETE', 'TRIGGER']),
    description: z.string().min(20).max(400),
    output: z.string().min(1),
  })
  .strict();
export type McpToolContract = z.output<typeof McpToolContractSchema>;

/**
 * Declared once, asserted against manifest.yml in `tests/manifest.test.ts`.
 * Adding a tool without a manifest action (or drifting an input) fails `npm test`.
 */
export const MCP_TOOLS = [
  {
    key: 'get-release-risk',
    name: 'Get release risk',
    actionVerb: 'GET',
    description:
      'Score the ship risk of a Jira version from blockers, overdue and unassigned work, and return evidence links for every factor.',
    output: 'ReleaseRiskReport',
    schema: GetReleaseRiskInputSchema,
  },
  {
    key: 'trace-decision',
    name: 'Trace decision',
    actionVerb: 'GET',
    description:
      'Find the Confluence pages that record why a decision was made and quote the decision sentence with its page link.',
    output: 'DecisionTraceReport',
    schema: TraceDecisionInputSchema,
  },
  {
    key: 'find-owner',
    name: 'Find owner',
    actionVerb: 'GET',
    description:
      'Recommend who owns a code area from Bitbucket commit and pull request history, with the commits used as evidence.',
    output: 'OwnershipReport',
    schema: FindOwnerInputSchema,
  },
] as const satisfies readonly (McpToolContract & { schema: z.ZodType })[];

/* -------------------------------------------------------------------------- */
/* Forge Bridge (UI -> resolver)                                              */
/* -------------------------------------------------------------------------- */

export const SiteUrlSchema = z.url({
  protocol: /^https?$/u,
  hostname: /^(?!api\.atlassian\.com\.?$)./iu,
});

export const ForgeResolverSiteContextSchema = z.object({
  context: z.object({ siteUrl: SiteUrlSchema }),
});

export const IssuePanelContextSchema = z
  .object({
    issueKey: z.string().min(1).max(60),
    /** Optional override; when absent the panel uses the unreleased versions of the project. */
    versionName: z.string().min(1).max(120).optional(),
  })
  .strict();
export type IssuePanelContext = z.output<typeof IssuePanelContextSchema>;

/**
 * Confluence macro context. Both fields are optional: a macro inserted without
 * configuration falls back to the project and the next unreleased version, so
 * the page renders something useful instead of an error.
 */
export const MacroContextSchema = z
  .object({
    projectKey: ProjectKeySchema.optional(),
    versionName: z.string().min(1).max(120).optional(),
  })
  .strict();
export type MacroContext = z.output<typeof MacroContextSchema>;

/* -------------------------------------------------------------------------- */
/* Tool results (shared by Rovo actions, MCP tools and bridge resolvers)      */
/* -------------------------------------------------------------------------- */

/**
 * Every tool returns either a report or a typed failure. Agents (Rovo, Claude,
 * Cursor) get the same envelope, so a failure is never mistaken for an answer.
 */
export const ReleaseRiskResultSchema = z.discriminatedUnion('status', [
  z.object({ status: z.literal('ok'), report: ReleaseRiskReportSchema }).strict(),
  z.object({ status: z.literal('error'), error: ToolErrorSchema }).strict(),
]);
export type ReleaseRiskResult = z.output<typeof ReleaseRiskResultSchema>;

export const DecisionTraceResultSchema = z.discriminatedUnion('status', [
  z.object({ status: z.literal('ok'), report: DecisionTraceReportSchema }).strict(),
  z.object({ status: z.literal('error'), error: ToolErrorSchema }).strict(),
]);
export type DecisionTraceResult = z.output<typeof DecisionTraceResultSchema>;

export const OwnershipResultSchema = z.discriminatedUnion('status', [
  z.object({ status: z.literal('ok'), report: OwnershipReportSchema }).strict(),
  z.object({ status: z.literal('error'), error: ToolErrorSchema }).strict(),
]);
export type OwnershipResult = z.output<typeof OwnershipResultSchema>;

/** The Jira issue panel and the Confluence macro render the same release report. */
export const PanelReportSchema = ReleaseRiskResultSchema;
export type PanelReport = ReleaseRiskResult;

/* -------------------------------------------------------------------------- */
/* One-screen release confidence (Forge Bridge only)                           */
/* -------------------------------------------------------------------------- */

export const RELEASE_CONFIDENCE_LIMITS = Object.freeze({
  decisionPages: 2,
  ownerAreas: 2,
  candidatesPerArea: 2,
  errorMessageLength: 500,
});

const ConfidenceErrorResultSchema = z
  .object({
    status: z.literal('error'),
    error: ToolErrorSchema.extend({
      message: ToolErrorSchema.shape.message.max(RELEASE_CONFIDENCE_LIMITS.errorMessageLength),
    }),
  })
  .strict();
export type ConfidenceErrorResult = z.output<typeof ConfidenceErrorResultSchema>;

const ConfidenceRiskResultSchema = z.discriminatedUnion('status', [
  ReleaseRiskResultSchema.options[0],
  ConfidenceErrorResultSchema,
]);

const ConfidenceDecisionResultSchema = z.discriminatedUnion('status', [
  DecisionTraceResultSchema.options[0].extend({
    report: DecisionTraceReportSchema.extend({
      topic: TraceDecisionInputSchema.shape.topic,
      decisions: DecisionTraceReportSchema.shape.decisions.max(RELEASE_CONFIDENCE_LIMITS.decisionPages),
    }),
  }),
  ConfidenceErrorResultSchema,
]);

export const ConfidenceAreaResultSchema = z
  .object({
    area: FindOwnerInputSchema.shape.area,
    result: z.discriminatedUnion('status', [
      OwnershipResultSchema.options[0].extend({
        report: OwnershipReportSchema.extend({
          area: FindOwnerInputSchema.shape.area,
          candidates: OwnershipReportSchema.shape.candidates.max(RELEASE_CONFIDENCE_LIMITS.candidatesPerArea),
        }),
      }),
      ConfidenceErrorResultSchema,
    ]),
  })
  .strict();

export const ReleaseConfidenceSchema = z
  .object({
    risk: ConfidenceRiskResultSchema,
    decisionEvidence: ConfidenceDecisionResultSchema,
    ownerRecommendations: z.discriminatedUnion('status', [
      z
        .object({
          status: z.literal('ok'),
          areas: z.array(ConfidenceAreaResultSchema).max(RELEASE_CONFIDENCE_LIMITS.ownerAreas),
        })
        .strict(),
      ConfidenceErrorResultSchema,
    ]),
  })
  .strict();
export type ReleaseConfidence = z.output<typeof ReleaseConfidenceSchema>;
