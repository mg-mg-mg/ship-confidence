# Privacy Policy — Ship Confidence

Ship Confidence is an Atlassian Forge app for Jira and Confluence
(`ari:cloud:ecosystem::app/f6d794f2-90f6-4d61-91af-4afa3c46d4ea`).

Last updated: **11 December 2026**

## Summary

| Question | Answer |
| --- | --- |
| Where does the app run? | Entirely on Atlassian Forge, inside the customer's own Atlassian site (*Runs on Atlassian*) |
| Does it send customer data to an external server? | No |
| Does it send data to an external LLM or AI provider? | No — scoring is deterministic and rule-based |
| Does it store personal data? | No |
| What access does it need? | Read-only Jira and Confluence scopes |

## 1. Where Ship Confidence runs

Ship Confidence runs on the Atlassian Forge platform. Its code executes in
Atlassian's infrastructure, on the site where it is installed, and it is
eligible for Atlassian's *Runs on Atlassian* compliance programme. There is no
server, hosting account or database operated by the app's author that receives
customer data.

## 2. What the app reads, and when

The app reads from the customer's own Atlassian site only, at the moment it is
asked to answer, and always with the permissions of the person using it
(`api.asUser()`):

- **Jira** — versions of a project, issue search results for a fix version
  (status, priority, due date, assignee), and issue assignees/reporters with
  their account IDs and display names.
- **Confluence** — content search results for a topic, the page bodies of the
  matching pages (to quote the decision sentence), and space information.

This data is used to compute the release risk score, to rank and quote decision
pages, and to recommend owners. It is turned into the response shown in the Jira
issue panel, the Confluence macro, the Rovo agent, or an MCP tool call, and then
the app forgets it.

## 3. What the app does not do

- **No external transmission.** The app makes no request to any host outside
  the Atlassian site where it is installed. Its only HTTP calls are to that
  site's own Jira and Confluence REST APIs, through the Forge runtime.
- **No LLM or AI provider calls.** No customer data is sent to OpenAI, Anthropic,
  Google or any other model provider. Forge LLM credits are not used.
- **No telemetry or analytics.** No third-party SDKs, tracking, or usage
  reporting.
- **No storage.** The app declares no Forge storage module: no key-value store,
  no custom entity store, no external database, no cache that survives the
  request.

## 4. Personal data

Ship Confidence does not collect, store, or transmit personal data. Names,
avatars and account IDs it displays are read from the customer's own Atlassian
site at request time, under the viewer's permissions, and are not copied
anywhere. One consequence: in the app's Atlassian distribution settings, the
answer to *"Does your app store personal data?"* is **No**.

## 5. Permissions the app requests

All scopes are read-only. The app requests no write access to Jira or
Confluence.

| Scope | Used for |
| --- | --- |
| `read:jira-work` | Project versions and issue search behind the risk score and owner evidence |
| `read:jira-user` | Assignee/reporter display names for owner recommendations |
| `read:confluence-content.all` | Reading page bodies to quote the decision sentence and its link |
| `read:confluence-space.summary` | Space names and keys when searching for decisions |
| `search:confluence` | CQL content search for decision pages |

A site administrator reviews and approves these scopes during installation.

## 6. Retention and removal

Because the app stores nothing, there is no retained data to delete. Uninstalling
Ship Confidence from a site ends its access immediately; the app's stored
configuration does not exist beyond the manifest itself.

## 7. Contact

Questions about this policy or about the app's data handling:

**Mingyun Chae (TriAstra)** — coalsrbs7@gmail.com

## 8. Changes

If this policy changes, the updated version will be published in this file with
a new date above.
