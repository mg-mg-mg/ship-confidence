# Ship Confidence

**"Can we ship this release?" answered with evidence, not vibes.**

Ship Confidence is an Atlassian Forge app that scores the risk of a Jira version
from work data, finds related Confluence decisions, and recommends owners from
Jira work history. The Jira issue panel and Confluence macro show all three in
one view. The same tools power the **Rovo actions, Rovo agent, and MCP server**.

## Try it in two minutes (judges)

1. **Install the app** — [Install Ship Confidence](https://developer.atlassian.com/console/install/f6d794f2-90f6-4d61-91af-4afa3c46d4ea?signature=AYABeJiZ624z8TVGcrRQJoegy%2FgAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBia%2FdqQvdf5qZ8rcl%2BM24vwAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDH4k%2F8jaE4297AsNcgIBEIA7BV1M8PQ4pyXrrnLJBLQxAJaajDIQlfg%2FDtHGEL5PwqP8%2B8iYmklLEZVXqotwPn3Q0W7EWHpomOCskfMAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgGFJ1aj9lu7834hpn3gve7NAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMUqNpnsocjYIVSGzfAgEQgDtBsdF8vqPgoNO0LjK5MLlUDrE3TpWvSJ2MEmxUSDt05y8RANzgrCxFOgu6DQdsLDEltF8WpSK7YMdu4QAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAYkTusHb5NgdKeuxHnEXVioAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAwdNZilavWVAI0LILwCARCAO%2FW85Yq6Y62HAG%2FqXha07yu%2BGdPYFDoMwNZzvGA9B0AO4u6rCAm%2BXYIsuz2xpA04AV5B962jKIHaWqemAgAAAAAMAAAQAAAAAAAAAAAAAAAAACQr2SmP%2BY4d5nBD95eaKGb%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADICGA56Y9Lv2bfNEnF1y04bJJwaBN3VStx8lQP1SrHsrxdOQEObScSZZ%2FRXlZ2bSRqf3Z2dJ6LWhcBLthSTrhVubtI%3D&product=jira&product=confluence) — distribution is *Sharing with anyone*, so any site admin can install it. Jira is required, Confluence optional; the app asks for five read-only scopes.
2. **Enable its MCP tools on the site** — Atlassian Administration → **Connected apps** → *Ship Confidence* → **View app details** → **Tools** → **Enable tools**. Exposure is off by default on every site.
3. **Connect an MCP client** — `https://mcp.atlassian.com/forge/f6d794f2-90f6-4d61-91af-4afa3c46d4ea`. The client opens Atlassian's consent screen; choose the site and approve.
4. **See it in the products** — in Jira open an issue and choose **App actions → Ship Confidence**, or insert the **Release confidence** macro on a Confluence page.

Step-by-step screenshots and troubleshooting: [`docs/judge-install-and-mcp.md`](docs/judge-install-and-mcp.md).

Built for **Codegeist 2026 — Apps for Software Teams**, targeting:

| Track | How this repo targets it |
| --- | --- |
| Apps for Software Teams (main) | Forge app with a Jira issue panel and a Confluence macro, reading Jira and Confluence |
| Best app with Atlassian MCP | `rovo:mcp` module exposes the same three actions as MCP tools over `https://mcp.atlassian.com/forge/<appId>` |
| Best Agents (Rovo) | `rovo:agent` + `rovo:skill` package a reusable release-triage playbook |

No LLM calls are made from the app: scoring is deterministic and rule-based, so
Forge LLM credits are not needed and every number is reproducible.

## One-screen release confidence

Open the Ship Confidence panel on a Jira issue or add the Release confidence
macro to a Confluence page. The view shows the risk score, factors, and Jira
evidence first. **Decision evidence** shows quoted passages from related
Confluence pages. **Owner recommendations** shows candidates for up to two
areas, with activity and evidence links. When a lookup fails, its section shows
the error and the available results stay visible.

For example, `SHIP 2.4.0` might show a 58/100 high-risk score with an unresolved
blocker, a linked rollback decision from the `ENG` space, and a recommended owner
for the `Billing` component with links to their Jira work.

## The three tools

| Tool | Question it answers | Sources |
| --- | --- | --- |
| `get-release-risk` | How risky is version `X` of project `Y`, and why? | Jira versions + issue search |
| `trace-decision` | Who decided this, when, and why? | Confluence content search |
| `find-owner` | Who should we ask about this area? | Jira issue assignees and reporters |

Every tool returns the same envelope, so a failure comes back as an explicit error
instead of an answer:

```json
{ "status": "ok", "report": { "...": "ReleaseRiskReport" } }
{ "status": "error", "error": { "code": "not-found", "message": "...", "retryable": false } }
```

Each risk factor carries `evidence` links (Jira issue URLs), each decision carries
a verbatim `quote` plus the page URL, and each owner candidate carries the Jira
issues that justify the recommendation. `limitations` states what the
data cannot prove instead of guessing.

## Architecture

```
src/
  shared/contracts.ts       Zod schemas = single source of truth for every boundary
  domain/                   Pure, unit-tested logic (no Forge imports)
    risk.ts                 Deterministic release scoring (6 weighted factors)
    decision.ts             Decision-page ranking + quote extraction
    ownership.ts            Recency-decayed ownership from work history
    errors.ts               GatewayError + tool error mapping
  services/                 Atlassian adapters; every response parsed by Zod
    jira.ts  jira-ownership.ts  confluence.ts  http.ts
  tools/                    Tool orchestration: validate -> fetch -> score -> contract check
  handlers/                 Forge action handlers + bridge resolvers
  ui/                       Forge UI Kit screens (Jira issue panel, Confluence macro)
  index.ts                  Forge entry point (exported handlers)
tests/                      Vitest: domain, contracts, tools, and manifest cross-checks
skills/release-confidence-triage/SKILL.md   rovo:skill playbook
manifest.yml                Modules, actions, MCP server, agent, skill, scopes
```

The manifest declares **multiple-app compatibility** (Jira required, Confluence
optional) so the Confluence macro can read Jira through `api.asUser().requestJira`.
Without that declaration, a Confluence-hosted function answers 404 for Jira routes.

`manifest.yml` and `src/shared/contracts.ts` cannot drift: `tests/manifest.test.ts`
converts each tool's Zod schema to JSON Schema and asserts that the manifest
declares exactly the same input names, types and `required` flags, that every
referenced function and resource exists, and that the agent and skill only use
actions that are declared.

## Strictness (agent-safe by construction)

`tsconfig.json` enables `strict`, `noUncheckedIndexedAccess`,
`exactOptionalPropertyTypes`, `noImplicitOverride`, `noImplicitReturns`,
`noFallthroughCasesInSwitch`, `noUnusedLocals`, `noUnusedParameters`,
`noUncheckedSideEffectImports`, `verbatimModuleSyntax`, `isolatedModules` and
`erasableSyntaxOnly`.

ESLint runs `typescript-eslint` **strictTypeChecked + stylisticTypeChecked** with
`consistent-type-assertions: never` (no `as`), `no-explicit-any`,
`no-unsafe-*`, `switch-exhaustiveness-check`, `strict-boolean-expressions`,
`explicit-function-return-type` and `no-non-null-assertion` — so an agent's
mistake fails `npm run check` instead of reaching a user.

```bash
npm ci
npm run check     # typecheck -> lint -> test -> build
```

## Local development

Requires Node 22+ and the Forge CLI (`npm i -g @forge/cli`).

```bash
npm ci
npm run check
forge login                 # Atlassian account with a developer site
forge register              # writes the real app.id into manifest.yml
forge variables set SHIP_CONFIDENCE_SITE_URL https://<site>.atlassian.net
forge variables set SHIP_CONFIDENCE_PROJECT_KEY KAN   # default project for the macro/panel
forge deploy --environment development
forge install --site <site>.atlassian.net --product Jira --product Confluence
forge tunnel                # optional: live function logs while developing
```

Forge variables are read in `src/config.ts` and validated with Zod.

### Trying the MCP server

1. `forge deploy` and install the app on a site.
2. In Atlassian Administration → Apps → your site → Connected apps, open the app
   and enable the tools under **Tools**.
3. Add `https://mcp.atlassian.com/forge/<appId>` as a remote MCP server:

```bash
claude mcp add --transport http ship-confidence https://mcp.atlassian.com/forge/<appId>
```

This path is verified end to end on a Free-plan site: an MCP client completes the OAuth 2.1
consent, `tools/list` returns `get-release-risk`, `trace-decision` and `find-owner`, and each
`tools/call` returns the same report the panel shows — including clickable issue evidence
(`docs/verification.md` has the requests, responses and the two bugs the check found).

## Live demo site

`https://ship-confidence.atlassian.net` runs app **2.5.0** on Jira + Confluence (Free
plan). The company-managed project **`SHIP`** (*Ship Confidence Release*) carries version
`1.0.0` and five demo issues, so opening any `SHIP` work item shows the panel with real
data (47/100 · HIGH). In the 2026 issue view an app panel is opt-in per work item:
**••• → View app actions → Ship Confidence**, after which a Jira administrator can pick
**Show for all work items** to make it the default. `docs/verification.md` records the
numbers, the screenshots in `evidence/`, and what is still unverified (Rovo Chat and Rovo
Studio need a paid plan; the MCP server itself is verified on Free).

## Known limits (also returned at runtime in `limitations`)

- Issue search is capped at 200 issues per release (two pages).
- Scope growth needs the version `startDate`; without it the factor is skipped.
- Ownership is inferred from Jira issue assignees and reporters only. Bitbucket is
  not read because Forge rejects a manifest that mixes Bitbucket workspace scopes
  with Jira/Confluence site scopes ([ECO-329](https://jira.atlassian.com/browse/ECO-329));
  a separate Bitbucket app or a Forge Remote is the supported route.
- No Teamwork Graph read yet.

## Roadmap

- Teamwork Graph integration for cross-product context (fourth bonus track).
- A companion Bitbucket app (or Forge Remote) for commit-level ownership.
- Release gate for Automation rules (`rovo:action` with `actionVerb: GET`).
- Marketplace listing and reviewer ticket for the published-app bonus.

## License

MIT — see [LICENSE](LICENSE).
