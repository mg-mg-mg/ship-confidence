# Live verification record — 2026-12-11

What was actually run against `https://ship-confidence.atlassian.net`, what the app
returned, and what is still unverified. Screenshots and PDFs are in `evidence/`.

## Environment

| Item | Value |
| --- | --- |
| Site | `https://ship-confidence.atlassian.net` (Jira Free + Confluence Free) |
| App | `ari:cloud:ecosystem::app/f6d794f2-90f6-4d61-91af-4afa3c46d4ea` |
| Deployed version | **2.5.0**, environment `development`, Runs on Atlassian eligible |
| Installs | Jira + Confluence, both `Up to date` at 2.5.0 |
| Forge variables | none — `SHIP_CONFIDENCE_SITE_URL` and `SHIP_CONFIDENCE_PROJECT_KEY` fall back to their defaults (`https://example.atlassian.net`, `KAN`), so a macro without a `projectKey` renders `KAN` |

`npm run check` (typecheck → lint → 48 tests → build) and `forge lint` both pass with
0 errors before the deploy. Nothing billable was added: *Billing and subscriptions* still
shows Rovo, Teams, Jira and Insights on **Free** (1 user) and the Rovo credits / Assets
rows deactivated (`evidence/billing-free-plan.png`).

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

## Jira issue panel — verified

Open any work item in `SHIP` (`/browse/SHIP-1`). The panel renders above *Activity*
with real data:

- `SHIP 1.0.0` — **47/100 · HIGH**
- verdict: *Ship only with an explicit go/no-go decision. Risk 47/100 (high): 1
  unresolved release blocker(s): SHIP-1; 2 overdue issue(s) out of 4 open; 1
  high-priority issue(s) without an assignee.*
- totals: 5 issues · 1 done · 1 blocked · 2 overdue · 2 unassigned
- factors: `+17 unresolved-blocker` (SHIP-1), `+20 overdue-issue` (SHIP-3, SHIP-1),
  `+4.7 unassigned-critical-work` (SHIP-2), `+5.3 high-priority-bug-load` (SHIP-1)
- `Evidence links: 5`

Screenshots: `evidence/issue-panel-SHIP-1.png`, `evidence/issue-panel-SHIP-1-detail.png`,
`evidence/issue-panel-SHIP-2.png` (SHIP-2 shows *Unassigned* in Details next to the
`unassigned-critical-work` factor).

**How Jira shows an app panel (2026 work-item view).** A `jira:issuePanel` is opt-in
per work item: open the issue, use **••• → View app actions → Ship Confidence**, and
the panel is added. A Jira administrator then gets **Show for all work items** in the
panel's own **•••** menu. That option is enabled on this site, so every work item now
opens with the panel already visible. No code change was needed for `SHIP`: the panel
takes the project from the issue key and picks the project's first unreleased version.

## Confluence macro — verified

`SHIP` space → *ADR-14 rollback policy for billing* renders the macro with `KAN 1.0.0`,
**46.3/100 · HIGH**, factor bars and 5 evidence links after the 2.5.0 deploy
(`evidence/confluence-macro-ADR14-KAN.png`). The macro reads Jira through
`api.asUser().requestJira`, which is why `manifest.yml` declares multi-app
compatibility.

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

Consequently `get-release-risk` is the only one of the three tools exercised against
live site data (through the panel and the macro). `trace-decision` and `find-owner` are
covered by unit tests only until Rovo Chat or an MCP client can call them.

## What would close the gap

1. A paid plan (or a Rovo trial) on the site, then ask the **Release confidence** agent
   "Why is our next release risky?", "Who decided the rollback policy?" and "Who owns
   billing/invoice?" — three tool calls, three links.
2. Or enable *Expose tools to MCP-compatible apps* and add
   `https://mcp.atlassian.com/forge/f6d794f2-90f6-4d61-91af-4afa3c46d4ea` to an MCP
   client (`claude mcp add --transport http ship-confidence <url>`).
