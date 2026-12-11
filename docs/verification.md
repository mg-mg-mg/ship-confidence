# Live verification record — 2026-12-11

What was actually run against the two Atlassian sites, what the app returned, and what is
still unverified. Screenshots and PDFs are in `evidence/`; the raw MCP requests and
responses are in this folder's sibling handoff evidence and quoted below.

## Environment

| Item | Value |
| --- | --- |
| Demo site | `https://ship-confidence.atlassian.net` (Jira Free + Confluence Free, 1 user) |
| Test site | `https://ship-confidence-eval.atlassian.net` (Jira Free + Confluence Free, `fastrustdev@gmail.com`) — the site the installation link was verified on |
| App | `ari:cloud:ecosystem::app/f6d794f2-90f6-4d61-91af-4afa3c46d4ea` |
| Code | `main` — `5b4d14a` (PR #9) on top of `d12d3d6` (PR #8), `212d0ab` (PR #7), `2eea774` (PR #6), `ce9cb67` (PR #5), `b9e8866` (PR #4), `f2e0f7a` (PR #3), `3292858` (PR #2), `ff68a94` (PR #1) |
| Deployed version | **2.5.0**, environment `production`, deployed 2026-12-11 06:54:29 UTC, Runs on Atlassian eligible |
| Installations | `0582d55a-1e28-4d19-8382-7267ba8697d7` (demo site, Jira required + Confluence) and `dd4f826d-3583-4990-bf57-f6714e05fff2` (test site, Jira required + Confluence) — both **Version 2 · Up-to-date** |
| Distribution | **Sharing with anyone** — installation link in `docs/judge-install-and-mcp.md` |
| MCP exposure | **Enabled** on both installations (Atlassian Administration → Connected apps → Ship Confidence → Tools) |
| Granted scopes | `read:jira-work`, `read:jira-user`, `read:confluence-content.all`, `read:confluence-space.summary`, `search:confluence` |
| Forge variables | none — `SHIP_CONFIDENCE_SITE_URL` and `SHIP_CONFIDENCE_PROJECT_KEY` fall back (`context.siteUrl`, then Jira `/serverInfo`, then `KAN`) |

`npm run check` (typecheck → lint → **101 tests in 13 files** → esbuild build) passes on
`5b4d14a`, and `forge lint` runs clean before each deploy. A static scan of `src/` and
`tests/` finds no `as` assertion, `any`, `@ts-ignore` or `eslint-disable`. Nothing billable
was added: *Billing and subscriptions* still shows Rovo, Teams, Jira and Insights on
**Free** (1 user), with the Rovo credits / Assets rows deactivated
(`evidence/billing-free-plan.png`). An app minor version does not require an install
upgrade; the production installation picks it up automatically.

### Why the production build is the one a developer sees

Forge serves an app developer the **development** installation ahead of production. While
development installs existed, the demo site kept rendering the older 2.5.0 development
build. They were uninstalled so the panel and the macro render the production build:

- Jira development install `684322e9-9757-47b9-ac21-9b03e99cf4cf`
- Confluence development install `606d1539-2d6d-4143-9048-8aee641dfaec`

There is currently **no development installation** (`forge install list` shows the two
production installations only). To work on the development environment again:

```
forge deploy -e development
forge install -p jira -e development
forge install -p confluence -e development
```

## Demo project (company-managed, so the issue panel can render)

`SHIP` — *Ship Confidence Release*, classic (company-managed) Jira Software project,
id `10002`. The other projects on the site (`KAN`, `SAM1`) are team-managed, where
Atlassian does not render Forge issue panels.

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

**How Jira shows an app panel (2026 work-item view).** A `jira:issuePanel` is opt-in
per work item: open the issue, use **••• → View app actions → Ship Confidence**, and
the panel is added. A Jira administrator then gets **Show for all work items** in the
panel's own **•••** menu, which is enabled on this site (confirmed on SHIP-2).

## Confluence macro — verified with real data

`SHIP` space → *ADR-14 rollback policy for billing* (page id `425985`) renders:

- `KAN 1.0.0` — **46.3/100 · HIGH**, 3 issues · 1 blocked · 2 overdue · 2 unassigned
- factors: `+17 unresolved-blocker` (KAN-6), `+20 overdue-issue` (KAN-4, KAN-6),
  `+9.3 unassigned-critical-work` (KAN-4, KAN-6), 5 evidence links
- limitation: *Scope growth was not evaluated because the version has no start-date
  baseline.*
- **Decision evidence**: the same ADR-14 link and quote as the Jira panel, Relevance 73%
- owner recommendation: `release-blocker` — MG, 33% (SHIP-1, KAN-6)

### The decision paragraph that had to be restored

The page's own history, read through the Confluence REST API:

| Version | When | Body |
| --- | --- | --- |
| 1 | before the macro work | `<p>During the 1.0.0 release review we decided to roll back the billing release automatically…</p>` |
| 2 | 2026-12-11T00:50:47Z | the decision paragraph is gone; only the app macro's extension node remains |
| 3 | 2026-12-11T03:57:41Z | development macro replaced by the production macro; body still empty |
| 4 | 2026-12-11T04:49:58Z | decision paragraph restored above the macro |

So the quote comes from real page prose. To undo the restore, pick version 3 from the page
history; the macro block itself is identical in both.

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
stopping at the first topic that ranks a decision page.

## Quote extraction — defect and fix (PR #3)

Before version 4 of the ADR page, both screens listed the right page but quoted
`ari:cloud:ecosystem::extension/f6d794f2-…/d50cfc5a-…/static/ship-confidence-macro …`
instead of a sentence. Two causes:

1. `src/services/confluence.ts`'s `toPlainText()` removed tags but kept the text inside
   a Confluence app macro's ADF nodes and glued it onto the page text.
2. `src/domain/decision.ts`'s `bestQuote()` seeded its best score at `-1`, so the first
   sentence won even when it scored 0, and a page with no sentences fell back to the
   first 400 characters of body text.

PR #3 removes the whole `ac:adf-*` subtree before the remaining tags are stripped, and
`bestQuote()` returns an empty string when no sentence mentions the topic or a decision
marker. Consequences:

- A page that only holds a macro now has an empty body and is dropped by the gateway,
  so the section shows *No related Confluence decision pages were found.*
- A page that records a decision in its title but has no supporting prose stays listed
  with its title and link; `quote` is empty, the panel and macro print *No decision
  sentence could be quoted from this page; open it to read the decision.*, and
  `trace-decision` adds a limitation saying so.

## Evidence links on Forge installations (PR #7)

Inside a Forge installation `api.asUser()` returns an issue whose `self` is the
`api.atlassian.com/ex/jira/{cloudId}` gateway, so links built from it opened a JSON 404.
`src/services/atlassian-links.ts` now detects the gateway host and builds
`https://<site>/browse/<KEY>` from the site URL, which the panel and macro receive as
`context.siteUrl`. Verified on the test site: every evidence link in the panel and the
macro pointed at `ship-confidence-eval.atlassian.net` and opened the issue page.

## MCP server — verified end to end (2026-12-11)

The `rovo:mcp` module exposes the same three actions at

```
https://mcp.atlassian.com/forge/f6d794f2-90f6-4d61-91af-4afa3c46d4ea
```

**What was run.** A standard MCP client (the official `@modelcontextprotocol/sdk`
`StreamableHTTPClientTransport`, the same OAuth 2.1 flow the MCP Inspector and Claude use)
connected to the test site as `fastrustdev@gmail.com`:

1. `POST` → **401** with `WWW-Authenticate: Bearer resource_metadata="…/.well-known/oauth-protected-resource/forge/<appId>"`.
2. Protected-resource metadata names the authorization server
   `https://auth.atlassian.com/VCeDsk8ZHncYF1g234fKtc4lNipbBhu3`; the client registered
   itself there (RFC 7591 dynamic client registration) with the loopback redirect
   `http://127.0.0.1:8765/callback`, PKCE `S256`.
3. The browser opened Atlassian's consent screen — **"Ship Confidence MCP verification is
   requesting access to Ship Confidence"**, site `ship-confidence-eval.atlassian.net`,
   permissions *Read, Write and Search* (the scope set `scopes_supported` advertises) —
   and was approved. The redirect carried an authorization code (a JWT naming the app
   `ari:cloud:ecosystem::app/f6d794f2-…` and the site's cloud id), which the client
   exchanged at `https://auth.atlassian.com/oauth/token`.
4. `initialize` → `tools/list` returned the three tools with their JSON Schemas and
   `readOnlyHint: true`.
5. `tools/call` for all three tools.

**What `tools/list` returned** (`get-release-risk` shown, the other two are the same shape):

```json
{
  "name": "get-release-risk",
  "description": "Score the ship risk of a Jira version from unresolved blockers, overdue and unassigned work, and return a Jira issue link for every risk factor.",
  "inputSchema": {
    "type": "object",
    "properties": { "projectKey": { "type": "string" }, "versionName": { "type": "string" }, "includeDoneIssues": { "type": "boolean" } },
    "required": ["projectKey", "versionName"],
    "additionalProperties": false
  },
  "annotations": { "title": "Get release risk", "readOnlyHint": true, "destructiveHint": false, "idempotentHint": true, "openWorldHint": false }
}
```

**What `tools/call` returned on 2.5.0** — real data from the test site, with clickable
links (abridged):

```
get-release-risk {"projectKey":"KAN","versionName":"1.0.0"}
  status ok · KAN 1.0.0 · score 9.3 · level low
  verdict "Ship: no structural risk found. Risk 9.3/100 (low): 2 high-priority issue(s) without an assignee."
  factor unassigned-critical-work +9.3 · evidence KAN-1, KAN-2 →
    https://ship-confidence-eval.atlassian.net/browse/KAN-1

find-owner {"area":"작업"}
  status ok · MG Eval (712020:fc1ebe48-…) · score 0.5 · lastActiveAt 2026-12-11T06:10:35Z
  evidence KAN-2, KAN-1, KAN-3 → https://ship-confidence-eval.atlassian.net/browse/KAN-2 …

trace-decision {"topic":"rollback policy for billing"}
  status ok · decisions [] · searchedSpaces []
  limitation "Confluence search returned no page for this topic; widen the wording or the space scope."
```

The empty `trace-decision` result is correct behaviour, not a failure: the test site has no
Confluence page whose body records a decision (its only page holds the app macro, which
PR #3 drops). On the demo site the same tool returns the ADR-14 page and its quoted
sentence inside the panel and the macro.

### Two defects the check found, and their fixes

The first `tools/call` of every tool answered

```json
{"status":"error","error":{"code":"invalid-input","message":": Invalid input: expected object, received undefined","retryable":false}}
```

1. **PR #8 — `event.payload` was always `undefined`.** Forge passes an `action`
   function its inputs at the **top level** of the payload and adds a `context` object
   beside them (`{ projectKey, versionName, context }`), but `src/handlers/actions.ts`
   read `event.payload`. The Jira panel and the Confluence macro go through resolvers, a
   different path, so nothing had exercised the action/Rovo/MCP path before.
   `actionInputs()` now keeps every top-level input, drops `context`, and unwraps an MCP
   `{ name, arguments }` envelope.
2. **PR #9 — evidence links pointed at the placeholder site.** With the payload fixed the
   report was correct but every link read
   `https://example.atlassian.net/browse/KAN-1`, because an agent or MCP invocation has no
   `context.siteUrl`. `currentSiteUrl()` now reads `baseUrl` from Jira
   `/rest/api/3/serverInfo` when the payload carries no site URL, validated by
   `SiteUrlSchema` so the gateway host can never come back.

Both are covered by `tests/actions.test.ts` (10 tests) and `tests/site.test.ts` (4 tests).

**Left as is.** Consent was granted for the `rovo:mcp` endpoint only on the **test** site.
The `Atlassian MCP` app was not installed on the demo site, so its Connected apps list
stays as the panel and macro verification left it. Only read-only tools are exposed; the
client that was used for this check is a throwaway registration and can be revoked from
the account's connected apps at any time.

## External installation and in-product rendering on the test site

The `Sharing with anyone` installation link was opened as `fastrustdev@gmail.com`, the
site `ship-confidence-eval.atlassian.net` was chosen, both products were connected, and
the console reported *Success, this app was installed!* with *Installation successful* on
the Jira and Confluence cards. On that site:

- Jira `KAN` (team-managed) — `KAN-1` panel: `KAN 1.0.0 · 9.3/100 · LOW`, 2 evidence
  links pointing at `ship-confidence-eval.atlassian.net/browse/KAN-1` and `/KAN-2`, both
  opening the issue page. The panel opens from **App actions (앱 작업 보기) → Ship
  Confidence**.
- Confluence — page *Release 1.0.0 confidence* renders the same `KAN 1.0.0 · 9.3/100` card.
- The macro picks the next unreleased version of `KAN` (or `SHIP_CONFIDENCE_PROJECT_KEY`);
  a site without that project, or a project without an unreleased version, shows the
  “no unreleased version” error.

## Rovo Chat, Rovo Studio and the Rovo agent — still unverified

The `rovo:agent` module (**Release confidence**, three conversation starters, the three
actions and the `release-confidence-triage` skill) is deployed, but **Rovo Chat / Studio is
not available on the Free plan**: Confluence's *Open Rovo Chat* offers *“Improve team
productivity with Rovo … Upgrade to Premium”*; the Rovo button in Jira shows the Free-plan
limits dialog; **Atlassian Administration → AI and Rovo → Agents** lists no agents, and
**Billing and subscriptions** shows `ROVO — Free plan` with **Rovo credits → Reactivate**
(credits deactivated). Reactivating them or starting a trial is a billing decision, so it
was left untouched.

What that leaves: the agent's prompt and its three action references are covered by
`tests/manifest.test.ts` (every action, skill and resource it names exists) and the actions
themselves are now proven through MCP, but **a live Rovo Chat conversation has not been
run**.

## What would close the remaining gap

1. A paid plan (or a Rovo trial) on the demo site, then ask the **Release confidence**
   agent “Why is our next release risky?”, “Who decided the rollback policy?” and “Who
   owns billing/invoice?” — three tool calls, three links.
2. ~~Enable *Expose tools to MCP-compatible apps* and call the three tools from an MCP
   client.~~ Done on both installations; see the section above.
