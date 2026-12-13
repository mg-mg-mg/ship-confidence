# Ship Confidence demo recording

**One take · target 3:25 · first frame is the live Jira panel**

## Pre-flight

- [ ] Sign in to [the demo site](https://ship-confidence.atlassian.net). Open [SHIP-1](https://ship-confidence.atlassian.net/browse/SHIP-1) in the company-managed **Ship Confidence Release** project (`SHIP`). Select **••• → View app actions → Ship Confidence** if the panel is closed. Start with the issue key and the loaded `SHIP 1.0.0` risk card in frame. The recorded score was `47/100 · HIGH`. Read the live score if it has changed.
- [ ] Open Confluence → **SHIP** space → **ADR-14 rollback policy for billing** (page ID `425985`). Leave the rollback sentence and the **Release confidence** macro within one short scroll. Confirm the source sentence is visible. “During the 1.0.0 release review we decided to roll back the billing release automatically when the payment error rate exceeds 2 percent.” The macro uses the site's default project, `KAN`, so expect `KAN 1.0.0` here.
- [ ] Open Atlassian Administration for the demo site → **Settings → Apps → Connected apps → Ship Confidence → View app details → Tools**. Confirm **Expose tools to MCP-compatible apps** reads **Enabled**. If it is off, use **Enable tools → Enable** before recording.
- [ ] Use **Claude Code** for MCP. Register the server before recording with the command below. Open Claude Code, enter `/mcp`, select `ship-confidence`, and complete Atlassian browser consent for **ship-confidence.atlassian.net** if prompted. Rehearse the exact prompt in the shot list once. Confirm all three calls succeed, then open a fresh chat and keep the rehearsal result ready in a separate terminal tab. The verification record documents client consent on the evaluation site, so check the demo-site connection in pre-flight.
- [ ] Open the [judge guide](https://github.com/mg-mg-mg/ship-confidence/blob/main/docs/judge-install-and-mcp.md) to **1. Install the app** for the closing shot. Keep the public [Install Ship Confidence] link visible.
- [ ] Set capture to **1920×1080** and browser zoom to **110%**. Hide bookmarks, close unrelated tabs and apps, and silence notifications. Arrange Jira, Confluence, Admin and the judge guide in that order, with the Claude Code window a switch away. Frame out account details. In Claude Code, keep the tool-call labels and summary in view with raw payloads collapsed.
- [ ] If a panel spins for **more than five seconds**, say its recovery line and switch once to the preloaded view. If that view also stalls, continue to the next beat. Restart the take after pre-flight if any required view was missed. If the opening panel is missing, reset before speaking.

```bash
claude mcp add --transport http ship-confidence https://mcp.atlassian.com/forge/f6d794f2-90f6-4d61-91af-4afa3c46d4ea
```

## Shot list

| Time | Surface | Exact click path | Exact text to paste | What must be visible for the beat to count | Recovery line if it fails |
| --- | --- | --- | --- | --- | --- |
| 0:00–0:10 | Jira opening | Start on the loaded **SHIP-1 → Ship Confidence** panel above **Activity**. Hold the frame. | None | Live issue key, **Ship Confidence**, and the `SHIP 1.0.0` risk card from frame one. | “Let me reopen the release panel.” Stop and reset. |
| 0:10–0:40 | Jira risk | In the panel, scroll from score and verdict to the risk factors. Point to **SHIP-1** under the unresolved blocker. | None | Score, risk level, and a linked issue beside a factor. | “I'll reopen the issue so you can see the blocker link.” Use the preloaded Jira view. |
| 0:40–1:05 | Jira decisions and owners | Scroll to **Decision evidence → ADR-14 rollback policy for billing**, then **Owner recommendations → billing**. | None | ADR title and quote, then a billing recommendation with its evidence links. | “I'll show the rollback decision on its source page.” Switch to Confluence and revisit this beat on the next take if needed. |
| 1:05–1:30 | Confluence | Switch to the preloaded **SHIP → ADR-14 rollback policy for billing** tab. Point to the source paragraph, then scroll to **Release confidence**. | None | Page title, 2 percent threshold in the source paragraph, and the `KAN 1.0.0` macro card. | “Here's the source decision while the release card loads.” Hold on the quote, then move on. |
| 1:30–1:50 | Atlassian Administration | Switch to the preloaded **Settings → Apps → Connected apps → Ship Confidence → View app details → Tools** tab. | None | **Ship Confidence** and **Enabled** under **Expose tools to MCP-compatible apps**. | “The app's Tools tab is where a site admin enables MCP access.” Continue to the connected client. |
| 1:50–3:00 | Claude Code | Switch to the fresh Claude Code chat → focus input → paste → Enter. Approve the Ship Confidence tool calls if prompted. Show the tool labels and response. | Call Ship Confidence's get-release-risk with projectKey SHIP and versionName 1.0.0, trace-decision with topic billing and spaceKeys SHIP, and find-owner with area billing. Show the score, ADR quote, and evidence links. For ownership, show the area and issue links only. | All three named tool calls, plus the returned risk, ADR evidence and billing issue links. | “I'll show the calls from my rehearsal on this same site.” Switch to the prepared MCP result. |
| 3:00–3:25 | Public install | Switch to the judge guide → **1. Install the app** → point to **Install Ship Confidence**. | None | The link label and **Sharing with anyone** in frame. Read both category names aloud. | “The public Forge install link is in the Devpost entry.” Open the preloaded judge guide. |

## Read aloud

- **0:00** “Can we ship this release? Ship Confidence puts that decision and the evidence behind it inside the Jira issue.”
- **0:10** “The panel scores the project's next unreleased version with deterministic rules. The unresolved blocker links straight to the issue behind it.”
- **0:40** “The panel brings in the rollback decision from Confluence. It also suggests who to ask about billing, using links to their Jira work.”
- **1:05** “Here's the original rollback decision in Confluence. The Release confidence macro on this page shows the demo site's default Jira project, KAN.”
- **1:30** “This site has enabled the app's tools for MCP clients. The calls use the permissions of the Atlassian user who connects.”
- **1:50** “I'm asking Ship Confidence for the release risk, the rollback decision and evidence for a billing owner. The tool results give me links I can open to check each answer.”
- **3:00** “Ship Confidence is entered in Apps for Software Teams and the Best app with Atlassian MCP bonus track. Site admins can try it through the public Forge link labeled Install Ship Confidence here and in Devpost.”

## YouTube upload

- [ ] Title — `Ship Confidence | Codegeist 2026 Demo`
- [ ] Description — `Ship Confidence is an Atlassian Forge app for checking release risk in Jira, tracing decisions in Confluence, and finding who to ask based on Jira work history. This demo shows the live issue panel, the Release confidence macro, and three Atlassian MCP tools. The public Forge install link and judge setup steps are in the Devpost entry.`
- [ ] Prepare a **3:2 thumbnail** from the Jira panel. Keep the issue key and risk card centered so they survive a preview crop.
- [ ] Set visibility to **Public** and video language to **English**. Play the public video and check the opening frame and audio.
- [ ] Paste the public YouTube watch URL into Devpost before **2026-12-23 05:00 KST**.

[Install Ship Confidence]: https://developer.atlassian.com/console/install/f6d794f2-90f6-4d61-91af-4afa3c46d4ea?signature=AYABeJiZ624z8TVGcrRQJoegy%2FgAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBia%2FdqQvdf5qZ8rcl%2BM24vwAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDH4k%2F8jaE4297AsNcgIBEIA7BV1M8PQ4pyXrrnLJBLQxAJaajDIQlfg%2FDtHGEL5PwqP8%2B8iYmklLEZVXqotwPn3Q0W7EWHpomOCskfMAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgGFJ1aj9lu7834hpn3gve7NAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMUqNpnsocjYIVSGzfAgEQgDtBsdF8vqPgoNO0LjK5MLlUDrE3TpWvSJ2MEmxUSDt05y8RANzgrCxFOgu6DQdsLDEltF8WpSK7YMdu4QAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAYkTusHb5NgdKeuxHnEXVioAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAwdNZilavWVAI0LILwCARCAO%2FW85Yq6Y62HAG%2FqXha07yu%2BGdPYFDoMwNZzvGA9B0AO4u6rCAm%2BXYIsuz2xpA04AV5B962jKIHaWqemAgAAAAAMAAAQAAAAAAAAAAAAAAAAACQr2SmP%2BY4d5nBD95eaKGb%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADICGA56Y9Lv2bfNEnF1y04bJJwaBN3VStx8lQP1SrHsrxdOQEObScSZZ%2FRXlZ2bSRqf3Z2dJ6LWhcBLthSTrhVubtI%3D&product=jira&product=confluence
