# Live verification record — 2026-12-11

What was actually run against `https://ship-confidence.atlassian.net`, what the app
returned, and what is still unverified. Screenshots and PDFs are in `evidence/`.

## Environment

| Item | Value |
| --- | --- |
| Site | `https://ship-confidence.atlassian.net` (Jira Free + Confluence Free, 1 user) |
| App | `ari:cloud:ecosystem::app/f6d794f2-90f6-4d61-91af-4afa3c46d4ea` |
| Code | `main` — PR #3 (`fix/strip-confluence-extension-quotes`) on top of PR #2 `3292858` and PR #1 `ff68a94` |
| Deployed version | **2.2.0**, environment `production`, produced from `main` after PR #3 merged, Runs on Atlassian eligible |
| Install | `0582d55a-1e28-4d19-8382-7267ba8697d7` — Jira (required) + Confluence, Version 2 · `Up-to-date` |
| Granted scopes | `read:jira-work`, `read:jira-user`, `read:confluence-content.all`, `read:confluence-space.summary`, `search:confluence` |
| Forge variables | none — `SHIP_CONFIDENCE_SITE_URL` and `SHIP_CONFIDENCE_PROJECT_KEY` fall back to their defaults (`https://example.atlassian.net`, `KAN`), so a macro without a `projectKey` renders `KAN` |

`npm run check` (typecheck → lint → 77 tests in 9 files → esbuild build) and
`forge lint` both pass with 0 errors before each deploy. A static scan of `src/`
and `tests/` finds no `as` assertion, `any`, `@ts-ignore` or `eslint-disable`.
Nothing billable was added: *Billing and subscriptions* still shows Rovo, Teams,
Jira and Insights on **Free** (1 user), with the Rovo credits / Assets rows
deactivated (`evidence/billing-free-plan.png`). An app minor version (2.0.0 →
2.1.0 → 2.2.0) does not require an install upgrade; the production installation
picks it up automatically.

### Why the production build is the one a developer sees

Forge serves an app developer the **development** installation ahead of production.
While development installs existed, this site kept rendering the older 2.5.0
development build. They were uninstalled so the panel and the macro render the
production build:

- Jira development install `684322e9-9757-47b9-ac21-9b03e99cf4cf`
- Confluence development install `606d1539-2d6d-4143-9048-8aee641dfaec`

There is currently **no development installation** (`forge install list` shows the
production installation only). To work on the development environment again:

```
forge deploy -e development
forge install -p jira -e development
forge install -p confluence -e development
```

The developer's own screens then show the development build again; other users of
the site keep seeing production.

## Demo project (company-managed, so the issue panel can render)

`SHIP` — *Ship Confidence Release*, classic (company-managed) Jira Software project,
id `10002`, created for this verification. The other projects on the site (`KAN`,
`SAM1`) are team-managed, where Atlassian does not render Forge issue panels.

Version **`1.0.0`** — unreleased, startDate `2026-11-24`, releaseDate `2026-12-18`.

| Issue | Type | Priority | Status | Due | Assignee | Labels |
| --- | --- | --- | --- | --- | --- | --- |
| SHIP-1 Payment retry loop drops invoices when the billing service times out | Bug | Highest | To Do | 2026-12-09 | MG | `billing`, `release-blocker` |
| SHIP-2 Add rollback gate to the deployment pipeline | Task | High | To Do | 2026-12-16 | *unassigned* | `ci`, `release` |
| SHIP-3 Show release risk score in the board sidebar | Story | Medium | To Do | 2026-12-04 | MG | `ui` |
| SHIP-4 Document the rollback runbook for the billing service | Task | Low | To Do | 2026-12-17 | *unassigned* | `billing`, `docs` |
| SHIP-5 Instrument invoice retry metrics | Task | Medium | **Done** | — | MG | `billing`, `observability` |

## Jira issue panel — verified with real data

Open any work item in `SHIP` (`/browse/SHIP-1`). The panel renders above *Activity*:

- `SHIP 1.0.0` — **47/100 · HIGH**
- verdict: *Ship only with an explicit go/no-go decision. Risk 47/100 (high): 1
  unresolved release blocker(s): SHIP-1; 2 overdue issue(s) out of 4 open; 1
  high-priority issue(s) without an assignee.*
- totals: 5 issues · 1 done · 1 blocked · 2 overdue · 2 unassigned
- factors: `+17 unresolved-blocker` (SHIP-1), `+20 overdue-issue` (SHIP-3, SHIP-1),
  `+4.7 unassigned-critical-work` (SHIP-2), `+5.3 high-priority-bug-load` (SHIP-1)
- `Evidence links: 5`
- **Decision evidence**: `ADR-14 rollback policy for billing` with the quote
  “During the 1.0.0 release review we decided to roll back the billing release
  automatically when the payment error rate exceeds 2 percent.” ·
  `Space SHIP · Last updated 2026-12-11T04:49:58.334Z · Relevance 73%`
- owner recommendations: `ui` — MG, ownership 17% (SHIP-3); `billing` — MG, 67%
  (SHIP-4, SHIP-5, SHIP-1, and KAN-4 from the other project), with
  *Recommendations use Jira issue activity. Git history is unavailable.*

The risk panel was verified on 2.0.0 (`evidence/issue-panel-SHIP-1.png`); Decision
evidence and Owner recommendations only render real data from 2.1.0 on, because the
topic derivation in PR #2 is what finds the ADR page
(`evidence/jira-SHIP-1-decision-evidence.png`).

**How Jira shows an app panel (2026 work-item view).** A `jira:issuePanel` is opt-in
per work item: open the issue, use **••• → View app actions → Ship Confidence**, and
the panel is added. A Jira administrator then gets **Show for all work items** in the
panel's own **•••** menu. That option is enabled on this site, so every work item now
opens with the panel already visible (confirmed on SHIP-2). No code change was needed:
the panel takes the project from the issue key and picks the project's first
unreleased version.

## Confluence macro — verified with real data

`SHIP` space → *ADR-14 rollback policy for billing* (page id `425985`).

The page carried a macro bound to the **development** environment, so removing the
development install broke it (*Error loading the extension!*). The block was replaced
in the editor with the production *Release confidence* macro and published as page
version 3 (2026-12-11T03:57:41Z). Version **4** (2026-12-11T04:49:58Z) restored the
decision paragraph above the macro and keeps the production macro block unchanged
(`evidence/confluence-425985-page-top.png`). The macro renders:

- `KAN 1.0.0` — **46.3/100 · HIGH**, 3 issues · 1 blocked · 2 overdue · 2 unassigned
- factors: `+17 unresolved-blocker` (KAN-6), `+20 overdue-issue` (KAN-4, KAN-6),
  `+9.3 unassigned-critical-work` (KAN-4, KAN-6), 5 evidence links
- limitation: *Scope growth was not evaluated because the version has no start-date
  baseline.*
- **Decision evidence**: the same ADR-14 link and quote as the Jira panel, Relevance
  73% (`evidence/confluence-425985-decision-evidence.png`)
- owner recommendation: `release-blocker` — MG, 33% (SHIP-1, KAN-6)

### The decision paragraph that had to be restored

The page's own history, read through the Confluence REST API:

| Version | When | Body |
| --- | --- | --- |
| 1 | before the macro work | `<p>During the 1.0.0 release review we decided to roll back the billing release automatically…</p>` |
| 2 | 2026-12-11T00:50:47Z | the decision paragraph is gone; only the app macro's extension node remains |
| 3 | 2026-12-11T03:57:41Z | development macro replaced by the production macro; body still empty |
| 4 | 2026-12-11T04:49:58Z | decision paragraph restored above the macro |

So the quote now comes from real page prose. To undo the restore, pick version 3 from
the page history; the macro block itself is identical in both.

## Decision evidence search — root cause and fix (PR #2)

The section was empty on 2.0.0 because the app searched Confluence with a topic built
from the version name and the highest-contribution factor codes:

```
type = page AND (title ~ "1.0.0 unresolved blocker overdue issue unassigned critical work" OR …)
```

That full phrase returned **0 results**. Measured directly against the site's REST API:

| CQL | Result |
| --- | --- |
| `type = page AND text ~ "1.0.0 unresolved blocker overdue issue unassigned critical work"` | 0 pages |
| `type = page AND text ~ "billing rollback invoice"` | 0 pages |
| `type = page AND text ~ "billing"` | page `425985` *ADR-14 rollback policy for billing* |

`text ~ "…"` is a phrase match, which is why a topic assembled from factor codes — and
even a three-word keyword phrase — finds nothing while a single domain keyword does.

PR #2 derives the topic in the release's own vocabulary (components and labels first,
then issue-summary words, with process words, numbers and version strings dropped) and
adds a bounded retry ladder: primary topic, then the individual keywords in order,
stopping at the first topic that ranks a decision page. Confluence errors still surface
as a section error, and an empty result keeps the primary topic with its limitation.

## Quote extraction — defect and fix (PR #3)

Before version 4 of the ADR page, both screens listed the right page but quoted
`ari:cloud:ecosystem::extension/f6d794f2-…/d50cfc5a-…/static/ship-confidence-macro com.atlassian.ecosystem …`
instead of a sentence (`evidence/before-restore_jira-metadata-quote.png`). Two causes:

1. `src/services/confluence.ts`'s `toPlainText()` removed tags but kept the text inside
   a Confluence app macro's ADF nodes — the extension id, the `guest-params` parameter
   and the rendered fallback — and glued it onto the page text.
2. `src/domain/decision.ts`'s `bestQuote()` seeded its best score at `-1`, so the first
   sentence won even when it scored 0, and a page with no sentences at all fell back to
   the first 400 characters of body text.

PR #3 removes the whole `ac:adf-*` subtree (paired and self-closing nodes, repeated
until stable) before the remaining tags are stripped, and `bestQuote()` returns an empty
string when no sentence mentions the topic or a decision marker. Consequences:

- A page that only holds a macro now has an empty body and is dropped by the gateway,
  so the section shows *No related Confluence decision pages were found.* instead of a
  page whose evidence is its own extension id.
- A page that records a decision in its title but has no supporting prose stays listed
  with its title and link; `quote` is empty, the panel and macro print *No decision
  sentence could be quoted from this page; open it to read the decision.*, and
  `trace-decision` adds a limitation saying so. `DecisionCandidateSchema.quote` allows
  the empty string for that case.

Unit tests cover the macro-after-prose storage (prose kept, ids dropped), a macro-only
page (no decision and no `ari:cloud:ecosystem` string in the result), a title-only
decision page (empty quote plus limitation), and ranking (empty quote instead of an
unrelated sentence).

## Rovo agent, Rovo Studio and MCP exposure — status

Both remain **unverified live** on this site, for plan reasons:

- **Rovo Chat / Studio is not available on the Free plan.** Confluence's *Open Rovo Chat*
  offers *"Improve team productivity with Rovo … Upgrade to Premium"*; the Rovo button in
  Jira shows the Free-plan limits dialog; **Atlassian Administration → AI and Rovo →
  Agents** lists no agents and *Manage in Studio* offers no site; **Billing and
  subscriptions** shows `ROVO — Free plan` with **Rovo credits → Reactivate** (credits
  deactivated). Reactivating the credits or starting a trial is a billing decision, so it
  was left untouched.
- **MCP exposure is off.** Connected apps → Ship Confidence → Details → **Tools**:
  *Expose tools to MCP-compatible apps* — **Disabled** ("Enabling this gives access to
  perform any action the app is capable of, on behalf of users"). Not enabled
  (`evidence/connected-apps-tools-mcp-disabled.pdf`).

`trace-decision` and `find-owner` do run live inside the panel and the macro: the
resolver calls both through `api.asUser()`, so the decision search and the ownership
lookup above are real site data. What is still unverified is invoking them as
**standalone** Rovo actions or MCP tools.

## What would close the gap

1. ~~Merge and deploy PR #2, then open `/browse/SHIP-1` and page 425985: *Decision
   evidence* should list *ADR-14 rollback policy for billing* with a quoted decision
   sentence and its page link.~~ Done on production 2.1.0 and still true on 2.2.0.
2. A paid plan (or a Rovo trial) on the site, then ask the **Release confidence** agent
   "Why is our next release risky?", "Who decided the rollback policy?" and "Who owns
   billing/invoice?" — three tool calls, three links.
3. Or enable *Expose tools to MCP-compatible apps* and add
   `https://mcp.atlassian.com/forge/f6d794f2-90f6-4d61-91af-4afa3c46d4ea` to an MCP
   client (`claude mcp add --transport http ship-confidence <url>`).
