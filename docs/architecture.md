# Architecture

## Why this shape

The hackathon judges score implementation, design, impact, innovation and
presentation equally. A single app has to serve three very different callers:

1. a human in a Jira issue panel or a Confluence page,
2. a Rovo agent that decides which tool to call,
3. an external MCP client (Claude, Cursor) that sees only tool names and JSON schemas.

So the code is split at one line: **contracts define the outside, domain defines
the truth, services define the outside world.**

```
handlers/ui ─┐
             ├→ tools (validate → fetch → score → re-validate) → services (Zod-parsed HTTP)
rovo action ─┘            │
                          └→ domain (pure functions, no imports from Forge)
```

Nothing in `domain/` imports `@forge/api`, so every scoring decision is testable
without a site, and the same function is used by the panel, the agent and MCP.

## Release risk scoring (deterministic, no LLM)

| Factor | Weight | Intensity rule |
| --- | --- | --- |
| `unresolved-blocker` | 0.34 | blockers / 2, capped |
| `overdue-issue` | 0.20 | (overdue / open) × 2, capped |
| `unassigned-critical-work` | 0.14 | unassigned high+ / 3, capped |
| `high-priority-bug-load` | 0.14 | (high+ bugs / open) × 1.5, capped |
| `stale-in-progress` | 0.09 | in-progress untouched 7+ days / 4, capped |
| `scope-growth` | 0.09 | (issues added after version start / start count) × 2, capped |

`contribution = weight × 100 × intensity`. The score is the sum, clamped to
0–100. Levels: `<25` low, `<50` medium, `<75` high, else critical; a single
`Highest`-priority blocker escalates the level to at least `high`.

A blocker is an issue labelled `release-blocker` or carrying `Highest` priority.

## Decision tracing

Confluence search supplies candidates; `domain/decision.ts` scores each page by
title matches (0.30), body matches (0.20), decision-language markers (0.25:
"decided", "ADR-14", "policy", "결정", "방침" …) and recency (0.15 / 0.10 / 0.02).
Pages under 0.20 relevance are dropped, and the best-scoring sentence of the page
is returned as `quote` so the agent quotes instead of paraphrasing.

## Ownership inference

Each Jira issue that mentions the area is a touch weighing 1 (a merged pull
request would weigh 1.6), decayed with a 180-day half-life. Full confidence is
reached at 6 weighted touches, so the score reflects "who works this area now",
not lifetime issue count.

The Bitbucket adapter exists in the challenge design but not in the deployed
manifest: Forge refuses to combine Bitbucket workspace scopes with Jira and
Confluence site scopes in one app (ECO-329), so commit-level ownership needs a
companion app or a Forge Remote.

## Trust boundaries

- Forge action payloads, bridge payloads and MCP tool inputs enter as `unknown`
  and are parsed by the Zod schema in `shared/contracts.ts`; an invalid payload
  becomes `{ status: "error", code: "invalid-input" }` before any API call.
- Every Atlassian response is parsed by `services/http.ts`. A shape change becomes
  a typed tool error, never an unhandled exception.
- Every report is re-validated against its own contract before it leaves the app,
  so a future refactor that breaks the envelope fails in tests or at runtime with
  a clear message.
- `manifest.yml` is validated against the contracts in `tests/manifest.test.ts`;
  a new tool cannot ship without its manifest action, function and input schema.
