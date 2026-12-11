# Installing Ship Confidence and enabling its MCP tools

Ship Confidence is distributed as an unlicensed Forge app, so it is installed from
an **installation link** rather than the Atlassian Marketplace. This page covers the
three steps a judge or any site admin needs: install the app, turn on its MCP
tools for the site, and point an MCP client at them.

Verified on `https://ship-confidence.atlassian.net` (Jira Free + Confluence Free)
on 2026-12-11.

## 1. Install the app

Distribution is set to **Sharing with anyone**: anyone holding the installation
link can install the app on any Atlassian site.

**[Install Ship Confidence](https://developer.atlassian.com/console/install/f6d794f2-90f6-4d61-91af-4afa3c46d4ea?signature=AYABeJiZ624z8TVGcrRQJoegy%2FgAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBia%2FdqQvdf5qZ8rcl%2BM24vwAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDH4k%2F8jaE4297AsNcgIBEIA7BV1M8PQ4pyXrrnLJBLQxAJaajDIQlfg%2FDtHGEL5PwqP8%2B8iYmklLEZVXqotwPn3Q0W7EWHpomOCskfMAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgGFJ1aj9lu7834hpn3gve7NAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMUqNpnsocjYIVSGzfAgEQgDtBsdF8vqPgoNO0LjK5MLlUDrE3TpWvSJ2MEmxUSDt05y8RANzgrCxFOgu6DQdsLDEltF8WpSK7YMdu4QAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAYkTusHb5NgdKeuxHnEXVioAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAwdNZilavWVAI0LILwCARCAO%2FW85Yq6Y62HAG%2FqXha07yu%2BGdPYFDoMwNZzvGA9B0AO4u6rCAm%2BXYIsuz2xpA04AV5B962jKIHaWqemAgAAAAAMAAAQAAAAAAAAAAAAAAAAACQr2SmP%2BY4d5nBD95eaKGb%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADICGA56Y9Lv2bfNEnF1y04bJJwaBN3VStx8lQP1SrHsrxdOQEObScSZZ%2FRXlZ2bSRqf3Z2dJ6LWhcBLthSTrhVubtI%3D&product=jira&product=confluence)**

Open the link while signed in to Atlassian, choose the site, and approve the
five read-only scopes (`read:jira-work`, `read:jira-user`,
`read:confluence-content.all`, `read:confluence-space.summary`,
`search:confluence`). A site administrator has to approve the installation.

- **Jira is required, Confluence is optional.** The link carries
  `product=jira&product=confluence`, so a Confluence connection is offered when
  the site has Confluence and skipped when it does not.
- **The link installs the latest production deployment** — currently version
  `2.5.0`, deployed 2026-12-11 06:54 UTC — not whatever commit is newest on
  `main`.
- **Regenerating the link invalidates the previous one.** If the link above stops
  working, a fresh one can be generated in Developer Console → Ship Confidence →
  Distribution → Generate new link.
- Installation-link sharing is no longer offered once the app has a license in
  its manifest or has been submitted to the Marketplace.

### Try the Jira panel and Confluence macro

On the new Jira space UI for team-managed projects, open an issue, choose
**App actions** (앱 작업 보기) at the top right, and select **Ship Confidence**
to open the panel.

In Confluence, edit a page and insert the **Release confidence** macro. By
default, it uses the next unreleased version of the `KAN` Jira project (or the
project set in `SHIP_CONFIDENCE_PROJECT_KEY`). The Jira panel uses the open
issue's project. To try both views on a fresh site, create the `KAN` project
(or use the configured project), add at least one unreleased version, and set
**Fix version** on a few issues to the next unreleased version. Open one of
those issues to try the panel.

If the project has no unreleased version, both views show a “no unreleased
version” error. If the version exists but has no issues assigned to it, the
report has no Jira issue evidence.

## 2. Enable the MCP tools on the site

MCP exposure is a **per-site administrator setting and is off by default**, so every
site that installs the app has to turn it on once:

1. Open Atlassian Administration for the site → **Connected apps**
   (Settings → Apps → Connected apps).
2. Find **Ship Confidence** → **View app details** → **Tools**.
3. Under *Expose tools to MCP-compatible apps*, choose **Enable tools**, then
   confirm **Enable**.

The section then reads **Enabled**. All three tools are exposed together
(`get-release-risk`, `trace-decision`, `find-owner`); the preview does not allow
selecting them one at a time. Until this is on, a connected MCP client is told the
app may not expose tools on that site, and sees no tools at all.

## 3. Connect an MCP client

Register this remote MCP server in the client (Claude, Cursor, VS Code, ChatGPT, …):

```
https://mcp.atlassian.com/forge/f6d794f2-90f6-4d61-91af-4afa3c46d4ea
```

The client opens a browser consent screen: choose the site, review the scopes and
tools, and accept. Tool calls then run with **the connecting user's own Jira and
Confluence permissions** — the app can never read more than that person can.

Atlassian's MCP server pre-approves these redirect domains: `claude.ai`,
`claude.com`, `chatgpt.com`, `cursor`, `vscode.dev`, `localhost`, `127.0.0.1`.
A client on any other domain needs its redirect domain added by the organization
administrator (Connectors → Atlassian MCP server → Add domain).

## 4. What has been verified

- On a **Free plan** site the MCP toggle switches to **Enabled** without a plan
  upgrade, billing change or Rovo credits.
- The Atlassian account OAuth consent screen completes without a Rovo license, and a
  real MCP client (`@modelcontextprotocol/sdk`, the same OAuth 2.1 flow as the MCP
  Inspector and Claude) completes registration, consent and the token exchange.
- `tools/list` returns `get-release-risk`, `trace-decision` and `find-owner` with their
  schemas and `readOnlyHint: true`; `tools/call` returns the same report the Jira panel
  shows, with issue links that point at the connected site.
- The app is installed from this link on a second, independent site
  (`ship-confidence-eval.atlassian.net`) and its panel and macro render there.

`docs/verification.md` records the requests, the responses and the two defects the
end-to-end check found and fixed (app version 2.5.0).
