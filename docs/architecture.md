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

## One-screen release confidence

The Jira panel calls `getReleaseConfidenceForIssue` and the Confluence macro calls
`getReleaseConfidenceForMacro`. The resolver selects the Jira project and version
using the existing bridge context and runs `get-release-risk`. It builds the
decision topic from the release's own vocabulary: components and labels first,
then the words of the issue summaries, with process words (`release`, `ci`,
`overdue`), bare numbers and version strings dropped. A term several issues share
outranks a one-off, and the order is deterministic. The top three keywords form
the primary topic; the individual keywords become the retry ladder below.
Release issue components take priority over labels when choosing up to two owner
areas. The resolver uses the Jira issues from the risk lookup and considers
evidence for higher-contribution factors before the remaining release issues.
If there are no usable components or labels, it falls back to the strongest
factor codes.

Confluence's `text ~ "..."` is a phrase search, so a combined topic can miss a
page that one keyword finds: `text ~ "billing"` returns `ADR-14 rollback policy
for billing`, while `text ~ "billing rollback invoice"` returns nothing. The
resolver therefore calls `trace-decision` with the primary topic, and when that
search ranks no decision page it retries with the individual keywords in order
(at most three), stopping at the first topic that ranks a decision. A Confluence
error ends the ladder immediately as a section error, and an empty result keeps
the primary topic with its limitation, so the panel never presents a narrowed
topic as the whole answer.

After the risk report is ready, the resolver calls `trace-decision` and at most
two `find-owner` lookups in parallel. It requests up to two decision pages and two
candidates per area. Both surfaces validate the composite Zod payload and render
it with the same Forge UI Kit component. The risk report, decision evidence, and
owner recommendations each carry their own success or error status. An owner
lookup can also fail independently within its area. A risk error prevents the
decision lookup. Owner lookups can still run when the resolver already has issue
areas. Jira work contributes to the ownership score and appears
as Jira issue links. Commit and pull request counts represent repository activity,
which the current Jira-backed lookup cannot verify.

For example, a release whose issues carry the labels `billing`, `ci` and
`release-blocker` and whose summaries talk about payment retries and rollback
produces the topics `billing retry rollback`, then `billing`, `retry`, `rollback`,
and an owner lookup for the `Billing` component.
If Confluence refuses the search, the risk score and Billing recommendations
remain visible beside the decision error.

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

`domain/decision.ts` also owns `topicKeywords`, the shared vocabulary filter used
by the resolver to turn issue metadata into a topic.

Confluence search supplies candidates; `domain/decision.ts` scores each page by
title matches (0.30), body matches (0.20), decision-language markers (0.25:
"decided", "ADR-14", "policy", "결정", "방침" …) and recency (0.15 / 0.10 / 0.02).
Pages under 0.20 relevance are dropped, and the best-scoring sentence of the page
is returned as `quote` so the agent quotes instead of paraphrasing. A sentence only
qualifies when it mentions the topic or decision language; a page that carries the
decision in its title alone comes back with an empty `quote` rather than an
unrelated sentence. The Confluence adapter strips the `ac:adf-*` nodes of app
macros before reading page text, so macro parameters never reach a quote.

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
  and are parsed by the Zod schemas in `shared/contracts.ts`. An invalid payload
  becomes a typed `invalid-input` error before any API call.
- Every Atlassian response is parsed by `services/http.ts`. A shape change becomes
  a typed tool error, never an unhandled exception.
- Every report is re-validated against its own contract before it leaves the app,
  so a future refactor that breaks the envelope fails in tests or at runtime with
  a clear message.
- `manifest.yml` is validated against the contracts in `tests/manifest.test.ts`;
  a new tool cannot ship without its manifest action, function and input schema.
