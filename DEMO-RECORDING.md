# Ship Confidence demo recording

**One continuous live take · 3:25 · first frame is the live Jira panel**

> What is the strongest single reason to hold today's release — and where is it written down?

## Pre-flight

- [ ] Sign in to [the demo site](https://ship-confidence.atlassian.net). Open [SHIP-1](https://ship-confidence.atlassian.net/browse/SHIP-1) in the company-managed **Ship Confidence Release** project (`SHIP`). Select **••• → View app actions → Ship Confidence** if the panel is closed. Confirm the loaded panel is for `SHIP 1.0.0` and lists SHIP-1 under `unresolved-blocker`. Check that the ADR quote and billing owner recommendation are available for the opening caption. The previous recording showed `47/100 · HIGH`. Read the actual badge and verdict again during the take.
- [ ] Rehearse **SHIP-1 → status dropdown → Done** using Jira's native controls. Record the starting status and Resolution before the rehearsal (the verified starting status was **To Do**). Confirm the workflow offers a return transition from **Done** to the starting status and check that it restores the original Resolution. Restore both after rehearsal and after every take, including aborted takes. Reopen the panel and confirm SHIP-1 is back under `unresolved-blocker` before the next take.
- [ ] Confirm the reload path after the transition. Close and reopen the issue panel using **••• → View app actions → Ship Confidence**. If the panel stays mounted or the report is stale, reload the Jira issue page and reopen the panel on camera. Rehearse the path that returns fresh data. Check that SHIP-1 disappears from the unresolved blocker evidence and the verdict changes. Keep any remaining risks visible.
- [ ] Open Confluence → **SHIP** space → **ADR-14 rollback policy for billing** (page ID `425985`). Leave the rollback sentence and the **Release confidence** macro within one short scroll. Confirm the source sentence is visible. “During the 1.0.0 release review we decided to roll back the billing release automatically when the payment error rate exceeds 2 percent.” The macro uses the site's default project, `KAN`, so expect `KAN 1.0.0` here.
- [ ] Open Atlassian Administration for the demo site → **Settings → Apps → Connected apps → Ship Confidence → View app details → Tools**. Confirm **Expose tools to MCP-compatible apps** reads **Enabled**. If it is off, use **Enable tools → Enable** before recording.
- [ ] Use **Claude Code** for MCP. Register the server with the command below. Enter `/mcp`, select `ship-confidence`, and complete Atlassian browser consent for **ship-confidence.atlassian.net** if prompted. The verification record documents client consent on the evaluation site. Check the demo site separately and rehearse the three calls **after** transitioning SHIP-1, within the 10-second window. Then start a fresh chat with only the setup message below.
- [ ] Open the [judge guide](https://github.com/mg-mg-mg/ship-confidence/blob/main/docs/judge-install-and-mcp.md) to **1. Install the app** for the closing shot. Keep the public [Install Ship Confidence] link visible.
- [ ] In OBS, capture one dedicated display at **1920×1080, 30 fps** and record **H.264/AAC MP4** with a **48 kHz stereo** audio track. Check mic levels in a rehearsal with narration through the transitions. Maximize the browser and use **110%** zoom. This captures the entire browser window and the switch to Claude Code in one recording. Hide bookmarks, close unrelated tabs and apps, and silence notifications. Arrange Jira, Confluence, Admin, and the judge guide in that order, with Claude Code one switch away. Frame out account details. In Claude Code, keep tool-call labels and the summary visible with raw payloads collapsed.
- [ ] Set the opening scroll position on the live panel at the SHIP-1 blocker link, with the score card above the viewport. Leave room for the opening captions with the evidence transcribed from this take. Record and narrate continuously. Add captions afterward and keep the screen sequence intact. If a required view is missing, a panel spins for more than five seconds, the verdict stays stale, or the three MCP calls miss the 10-second window, stop, restore SHIP-1, fix the problem, and restart from the opening frame.

```bash
claude mcp add --transport http ship-confidence https://mcp.atlassian.com/forge/f6d794f2-90f6-4d61-91af-4afa3c46d4ea
```

### Claude Code setup message (before recording)

> For my next question, use the Ship Confidence MCP server on ship-confidence.atlassian.net. Call `get-release-risk` with `projectKey` SHIP and `versionName` 1.0.0, `trace-decision` with `topic` billing and `spaceKeys` SHIP, and `find-owner` with `area` billing. Run them in parallel if available. From the returned evidence, give the strongest current reason to hold, the issue link, and the ADR quote and source. Summarize ownership with the area and issue links only. Wait for the question before calling any tools.

## Shot list

| Time | Surface | Action and visible evidence |
| --- | --- | --- |
| 0:00–0:15 | Jira opening | Start on the live **SHIP-1 → Ship Confidence** panel with the unresolved blocker link in view. The first caption names the blocker and shows its issue URL, the verbatim ADR-14 rollback sentence, and the billing owner shown in the take. Put the main question on screen and introduce the score later as a supporting caption. |
| 0:15–0:50 | Compare the hold evidence | Zoom in on the first risk factor, `unresolved-blocker`, with SHIP-1 and the single-blocker count visible. Keep the overdue and unassigned critical work rows in view for comparison. Follow the SHIP-1 link and read its priority (**Highest** in the verification record), current status, and the description of invoices dropped when the billing service times out. Back in the panel tab, show **Decision evidence → ADR-14** with its quote and source link. Point to the rollback trigger when payment errors exceed 2% and explain why the comparison makes SHIP-1 the strongest reason to hold. The list follows the scoring rules' display order, and the ADR comparison is the presenter's release judgment. Show **Owner recommendations → billing** with the recommended owner and supporting Jira issues, then briefly show the live pre-transition badge and verdict. |
| 0:50–1:20 | Resolve and reopen | Transition **SHIP-1 → Done** on camera. Reopen the panel using the rehearsed path. Show that SHIP-1 has dropped out of the unresolved blocker evidence, then show the changed verdict and badge. Caption both readings from this take and describe any risk that remains. |
| 1:20–2:05 | Confluence | Open the ADR-14 source page, point to the rollback sentence and its 2 percent threshold, then scroll to **Release confidence**. Identify **KAN 1.0.0** as the macro's default-project report. |
| 2:05–2:35 | Claude Code | Switch to the fresh chat. At **2:10–2:20**, submit exactly “Should we hold the 1.0.0 release? Give the strongest reason.” Show the question going in and all three named tool calls returning live against the post-transition data. Use the remaining time to point to the current Jira reason and link, the ADR quote and source, and the issue links behind the billing recommendation. |
| 2:35–3:00 | Administration | Open **Ship Confidence → View app details → Tools**. Show **Enabled** under **Expose tools to MCP-compatible apps**. |
| 3:00–3:25 | Public install | Open the judge guide → **1. Install the app**. Point to **Install Ship Confidence** and **Sharing with anyone**. Name the two submission categories. |

## Read aloud

- **0:00** “We're not asking for a risk score. We're asking one question: what is the strongest reason to hold this release, and where is it written down. For today's release, start with SHIP-1.”
- **0:15** “SHIP-1 is the open billing blocker. The linked Jira issue explains what happens when the billing service times out.”
  “The panel ranks this one first because it is the only open blocker tied to the billing rollback threshold in ADR-14. That is why it is the strongest reason to hold today.”
  “ADR-14 records the rollback threshold, and the billing recommendation points to someone who's worked on this area. Here's the panel's verdict before we close the issue.”
- **0:50** “I'll move SHIP-1 to Done in Jira and reopen the panel. The unresolved blocker is gone. Here's the updated verdict.” Read the actual change and any remaining risk from the refreshed panel.
- **1:20** “Here's the original decision in Confluence. The team agreed to roll back when the payment error rate exceeds two percent. The Release confidence macro below reports on KAN 1.0.0, this site's default project.”
- **2:05** “I'll ask Claude Code the same release question now.” After submitting, point to the calls as they return. “Get release risk gives us the current Jira evidence. Trace decision gives us the ADR passage and its source. Find owner gives us the Jira issues behind the billing recommendation.” Read the strongest reason supported by the live result.
- **2:35** “The site's admin enabled these tools under Connected apps. The client calls them using the Jira and Confluence permissions of the Atlassian user who connects.”
- **3:00** “Ship Confidence is entered in Apps for Software Teams and Best app with Atlassian MCP. Site admins can try it through the public Forge link labeled Install Ship Confidence. The same link is in Devpost.”

## YouTube upload

- [ ] Title — `Ship Confidence | Codegeist 2026 Demo`
- [ ] Description — `Ship Confidence helps release teams find the strongest reason to hold a release and open the source. This live demo shows a Jira blocker being resolved, the updated verdict, the Confluence decision, and three live Atlassian MCP calls. The public Forge install link and judge setup steps are in Devpost.`
- [ ] Prepare a **3:2 thumbnail** from the Jira panel. Keep the issue key and blocker evidence centered so they survive a preview crop.
- [ ] Add the opening evidence caption and the **Before / After** captions. Copy the score, risk level, and verdict from the live panel on each side of the transition. Show which evidence disappeared and what remains. Review the 10-second MCP segment for the submitted question and the three live calls.
- [ ] Set visibility to **Public** and video language to **English**. Play the public video and check the opening frame and audio.
- [ ] Paste the public YouTube watch URL into Devpost before **2026-12-23 05:00 KST**.

[Install Ship Confidence]: https://developer.atlassian.com/console/install/f6d794f2-90f6-4d61-91af-4afa3c46d4ea?signature=AYABeJiZ624z8TVGcrRQJoegy%2FgAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBia%2FdqQvdf5qZ8rcl%2BM24vwAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDH4k%2F8jaE4297AsNcgIBEIA7BV1M8PQ4pyXrrnLJBLQxAJaajDIQlfg%2FDtHGEL5PwqP8%2B8iYmklLEZVXqotwPn3Q0W7EWHpomOCskfMAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgGFJ1aj9lu7834hpn3gve7NAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMUqNpnsocjYIVSGzfAgEQgDtBsdF8vqPgoNO0LjK5MLlUDrE3TpWvSJ2MEmxUSDt05y8RANzgrCxFOgu6DQdsLDEltF8WpSK7YMdu4QAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAYkTusHb5NgdKeuxHnEXVioAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAwdNZilavWVAI0LILwCARCAO%2FW85Yq6Y62HAG%2FqXha07yu%2BGdPYFDoMwNZzvGA9B0AO4u6rCAm%2BXYIsuz2xpA04AV5B962jKIHaWqemAgAAAAAMAAAQAAAAAAAAAAAAAAAAACQr2SmP%2BY4d5nBD95eaKGb%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADICGA56Y9Lv2bfNEnF1y04bJJwaBN3VStx8lQP1SrHsrxdOQEObScSZZ%2FRXlZ2bSRqf3Z2dJ6LWhcBLthSTrhVubtI%3D&product=jira&product=confluence
