# Ship Confidence Devpost submission

## Project name

Ship Confidence

## Tagline

What's the strongest reason to hold today's release? Follow it to the Jira issue and the Confluence decision.

## Main category

Apps for Software Teams

## Bonus selection

Best app with Atlassian MCP

## Built with

`atlassian-forge` · `typescript` · `zod` · `jira` · `confluence` · `rovo` · `mcp` · `vitest`

## Repository URL

<https://github.com/mg-mg-mg/ship-confidence>

## Public Forge install link

<https://developer.atlassian.com/console/install/f6d794f2-90f6-4d61-91af-4afa3c46d4ea?signature=AYABeJiZ624z8TVGcrRQJoegy%2FgAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBia%2FdqQvdf5qZ8rcl%2BM24vwAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDH4k%2F8jaE4297AsNcgIBEIA7BV1M8PQ4pyXrrnLJBLQxAJaajDIQlfg%2FDtHGEL5PwqP8%2B8iYmklLEZVXqotwPn3Q0W7EWHpomOCskfMAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgGFJ1aj9lu7834hpn3gve7NAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMUqNpnsocjYIVSGzfAgEQgDtBsdF8vqPgoNO0LjK5MLlUDrE3TpWvSJ2MEmxUSDt05y8RANzgrCxFOgu6DQdsLDEltF8WpSK7YMdu4QAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAYkTusHb5NgdKeuxHnEXVioAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAwdNZilavWVAI0LILwCARCAO%2FW85Yq6Y62HAG%2FqXha07yu%2BGdPYFDoMwNZzvGA9B0AO4u6rCAm%2BXYIsuz2xpA04AV5B962jKIHaWqemAgAAAAAMAAAQAAAAAAAAAAAAAAAAACQr2SmP%2BY4d5nBD95eaKGb%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADICGA56Y9Lv2bfNEnF1y04bJJwaBN3VStx8lQP1SrHsrxdOQEObScSZZ%2FRXlZ2bSRqf3Z2dJ6LWhcBLthSTrhVubtI%3D&product=jira&product=confluence>

## Video URL

https://www.youtube.com/watch?v=8u4_0mVjCG0

The demo follows one live session on the demo site: SHIP-1 is moved to Done in Jira and the panel is reloaded, so the verdict changes from 47/100 HIGH with one unresolved release blocker to 24.7/100 LOW with zero blocked issues. A live MCP client then lists the three read-only tools and calls each one against the same site, returning the updated release risk, the ADR-14 decision quote, and the billing owner recommendation.

## Inspiration

What is the strongest single reason to hold today's release — and where is it written down? We built Ship Confidence for the moment someone needs to decide whether to ship and has to find the open Jira issue and the Confluence decision that bears on it.

## What it does

Ship Confidence helps a release lead identify the strongest reason to hold a Jira version and open the issue behind it. The Jira issue panel and the Confluence **Release confidence** macro bring that evidence together with decision excerpts and owner recommendations. The overall score is a supporting metric. The app exposes three read-only tools through Atlassian MCP and declares them as actions for its Rovo agent.

- **`get-release-risk`** returns the blockers and linked risk factors a team or MCP client uses to identify the strongest single reason to hold. The supporting 0–100 score uses six weighted rules, including unresolved blockers, overdue work, and unassigned critical work.
- **`trace-decision`** finds relevant Confluence pages and links to the source. It quotes a decision sentence when the page contains one it can extract.
- **`find-owner`** recommends people to ask using Jira assignee and reporter activity, weighted toward recent work. Recommendations cite the issues used to rank candidates.

The tools return structured results or errors, and reports describe limitations when the available data leaves gaps. When a lookup fails in the panel or macro, its section shows the error and the available results stay visible.

## How we built it

We built on Atlassian Forge with Node.js 22, Forge UI Kit, TypeScript, and Zod. The scoring rules run without LLM calls. The manifest declares the Jira panel, Confluence macro, read-only actions, Rovo agent and skill, and the MCP server. The app requests five read-only scopes. MCP exposure is enabled by a site admin, and tool calls use the connecting user's Jira and Confluence permissions.

Vitest covers contracts, domain rules, and manifest cross-checks. We verified the Jira panel and macro on two Free-plan sites, including a separate installation through the public link. On the evaluation site, an MCP client completed OAuth consent, discovered all three tools, and called each one. The Rovo agent is deployed. Live Rovo Chat and Studio remain unverified on the Free-plan sites.

## Judging criteria

| Criterion | What to look for |
| --- | --- |
| Technological Implementation (20%) | Forge evaluates the release with deterministic rules and exposes structured, read-only tools through Atlassian MCP. |
| Design (20%) | The Jira issue link, Confluence quote, and owner evidence form a path a release lead can follow from the panel. |
| Potential Impact (20%) | A release lead can take the blocker and its sources into a go/no-go review and see which risks remain once the issue is resolved. |
| Innovation/Idea (20%) | The same question about the strongest reason to hold leads to source evidence in Jira and through MCP. |
| Presentation (20%) | The video follows a live Jira transition and the refreshed verdict, then shows a live MCP client listing the three tools and calling each one. |

## Judge try-it steps

1. Open the **public Forge install link** above. A site admin selects a Jira site and approves the five read-only scopes. Connect Confluence as well to try the decision evidence and macro.
2. **Click first after install** — Open a Jira issue assigned to the project's next unreleased version and select **••• → View app actions → Ship Confidence**. On the team-managed issue view, use **App actions → Ship Confidence**. Start with the strongest reason to hold and open its linked Jira issue. Use the score as context. For a fresh site, create a Jira project called `KAN`, add an unreleased version named `1.0.0`, and set that **Fix version** on a few issues. Use an open overdue issue or an unassigned high-priority issue to give the report evidence to show.
3. In Confluence, open or create a page with a written decision, edit the page, and insert **Release confidence**. With default configuration the macro reads the next unreleased `KAN` version. A page about a component or label used by the Jira issues gives decision search a topic to match.
4. For MCP, open **Atlassian Administration → Settings → Apps → Connected apps → Ship Confidence → View app details → Tools → Enable tools → Enable**. Confirm the section reads **Enabled**.
5. Add `https://mcp.atlassian.com/forge/f6d794f2-90f6-4d61-91af-4afa3c46d4ea` as a remote server in your MCP client, choose the installed site on Atlassian's consent screen, and approve. For the seed data above, call `get-release-risk` with `{"projectKey":"KAN","versionName":"1.0.0"}` and open a returned issue link. Use `trace-decision` with a topic from your Confluence page and `find-owner` with a component or label from your Jira work.

[Full judge setup guide](https://github.com/mg-mg-mg/ship-confidence/blob/main/docs/judge-install-and-mcp.md)

## Draft claims omitted or narrowed

Owner reference for the submission.

| Draft claim | Reason |
| --- | --- |
| “Inside any Jira issue” and installation “in under two minutes” on any site | The panel needs app activation and a project with an unreleased version. Installation needs site-admin approval. The verification record gives no installation-time guarantee. |
| All six risk factors appear in the demo, including missing due dates | The README documents six scoring rules. The recorded SHIP report shows four contributing factors, and the checked sources do not establish missing due dates as a scored factor. The draft's 58/100 is illustrative. The recorded SHIP score was 47/100. |
| Zero hallucinations, agents never misread a result, and higher trust than an LLM | Deterministic scoring and structured errors are documented. The sources provide no general guarantee about client responses or comparative trust. |
| Every decision result includes a verbatim quote | The verification record shows results can have no decision sentence or no matching page. |
| Jira and Confluence show the exact same release on the demo site | The Jira panel follows the issue's project, `SHIP`. The macro defaults to `KAN`. |
| Any MCP client can connect and the Rovo agent was shown live | OAuth consent and redirect requirements apply. Live calls were verified through MCP, while Rovo Chat and Studio remain unverified. The draft also proposed Best Agents (Rovo). The submission selects the requested MCP bonus. |
| “100% TypeScript,” universal Zod coverage, and a limitations list on every reply | TypeScript and Zod are documented. The examples also show errors using an error envelope. The submission describes the stack and report behavior without universal claims. |
| Installation by a non-contributor | The verification confirms an independent evaluation site and a successful install. It does not establish the installer's contributor status. |
| Bitbucket evidence, Git-based ownership, and the proposed roadmap as submission features | The README documents Jira-based ownership and says Bitbucket is outside the current integration. Trend charts, Confluence writebacks, and deployment correlation are future ideas. |
