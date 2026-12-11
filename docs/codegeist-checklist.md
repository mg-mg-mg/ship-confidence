# Codegeist 2026 submission checklist (Ship Confidence)

Hard deadline: **2026-12-23 05:00 KST**. Registration is already done on Devpost
(working solo). Category: **Apps for Software Teams**.

## Evidence the judges will look for

| Requirement | Where it lives | Status |
| --- | --- | --- |
| Forge app + at least one Atlassian product connected | `manifest.yml` (`jira:issuePanel`, `macro`), `src/services/*` | 2.5.0 deployed and installed on Jira + Confluence; issue panel (SHIP) and macro (KAN) verified live — see `verification.md` |
| Best app with Atlassian MCP | `modules.rovo:mcp` (3 tools) | 2.5.0 deployed; exposure **Enabled** on both installs and `initialize` / `tools/list` / `tools/call` verified from a real MCP client — see `verification.md` |
| Best Agents (Rovo) | `modules.rovo:agent`, `modules.rovo:skill` | deployed; Rovo Chat/Studio needs a paid plan on this site, demo pending |
| Install link that judges can use | `forge install --site …` link | **Sharing with anyone**; installed from a second Atlassian account on `ship-confidence-eval.atlassian.net` |
| Demo video ≤ 5 min, first 10 s shows the app | not recorded | pending |
| Answer "how the main technical requirement is met" | README "Architecture" | ready |

## Verification run before submitting

```bash
npm run check            # typecheck + lint + test + build, all green
forge register           # real app.id
forge deploy -e development
forge install --site <dev-site> --product Jira --product Confluence
```

1. Issue panel shows score, factors and evidence links on a real issue
   (needs a company-managed project: team-managed projects do not render app issue panels).
   **Done** on `SHIP-1` / `SHIP-2` — 47/100 HIGH, 4 factors, 5 evidence links. Remember the
   panel is opt-in per work item: **••• → View app actions → Ship Confidence**, then
   *Show for all work items* to make it default.
2. Confluence macro renders the same report for a configured project/version. **Done** on
   the `SHIP` space ADR-14 page (KAN 1.0.0, 46.3/100 HIGH).
3. `https://mcp.atlassian.com/forge/<appId>` answers all three tools from an MCP client.
   **Done**: *Expose tools to MCP-compatible apps* enabled on both installs; `tools/list`
   lists the three tools and each `tools/call` returns a report with clickable evidence
   links (two defects found and fixed — PR #8, PR #9).
4. Rovo agent answers "Why is our next release risky?" with links.
   **Blocked**: Rovo Chat/Studio requires a paid plan (Rovo credits deactivated).
5. Install on a **second** Atlassian site (judge simulation) and repeat step 1.
   **Done** on `ship-confidence-eval.atlassian.net` — panel and macro rendered with real data.

## Screens to capture for the video

1. Jira issue panel: risk badge + factors + evidence links (first 10 seconds).
2. Confluence macro: release summary card.
3. Claude/Cursor: `get_release_risk` called over MCP with a JSON answer.
4. Rovo agent: delayed issue → decision quote → owner candidate.
