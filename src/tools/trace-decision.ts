import {
  DecisionTraceResultSchema,
  TraceDecisionInputSchema,
  type DecisionTraceResult,
} from '../shared/contracts';
import { rankDecisionPages } from '../domain/decision';
import { toToolError } from '../domain/errors';
import type { ConfluenceGateway } from '../services/confluence';
import { parseOrError } from './validation';

export interface TraceDecisionDeps {
  readonly confluence: ConfluenceGateway;
  readonly now: () => Date;
}

const CANDIDATES_PER_RESULT = 5;

/**
 * `trace-decision` — answers "who decided this, and why" from Confluence, with a
 * quote and a page link for every claim, or says that no page records a decision.
 */
export async function traceDecision(rawInput: unknown, deps: TraceDecisionDeps): Promise<DecisionTraceResult> {
  const parsed = parseOrError(TraceDecisionInputSchema, rawInput);
  if (!parsed.ok) {
    return { status: 'error', error: parsed.error };
  }
  const input = parsed.value;

  try {
    const pages = await deps.confluence.searchPages({
      topic: input.topic,
      ...(input.spaceKeys.length === 0 ? {} : { spaceKeys: input.spaceKeys }),
      candidateLimit: Math.max(10, input.maxPages * CANDIDATES_PER_RESULT),
    });

    const now = deps.now().toISOString();
    const decisions = rankDecisionPages(input.topic, pages, { maxPages: input.maxPages, now });

    const limitations: string[] = [];
    if (pages.length === 0) {
      limitations.push('Confluence search returned no page for this topic; widen the wording or the space scope.');
    } else if (decisions.length === 0) {
      limitations.push(
        `Searched ${pages.length} page(s) but none reads as a decision record; the answer may live in chat or a meeting note.`,
      );
    }
    const unquoted = decisions.filter((decision) => decision.quote.length === 0).length;
    if (unquoted > 0) {
      limitations.push(
        `${unquoted} page(s) matched but hold no sentence that quotes the decision; open the page to read it.`,
      );
    }
    limitations.push('Quotes are extracted from Confluence page bodies; confirm the page version before quoting formally.');

    const validated = DecisionTraceResultSchema.safeParse({
      status: 'ok',
      report: {
        topic: input.topic,
        decisions,
        searchedSpaces: [...input.spaceKeys],
        generatedAt: now,
        limitations,
      },
    });

    if (!validated.success) {
      const issue = validated.error.issues[0];
      return {
        status: 'error',
        error: {
          code: 'upstream-failure',
          message: `Report failed its own contract: ${issue === undefined ? 'unknown mismatch' : `${issue.path.join('.')} ${issue.message}`}`,
          retryable: false,
        },
      };
    }
    return validated.data;
  } catch (error) {
    return { status: 'error', error: toToolError(error) };
  }
}
