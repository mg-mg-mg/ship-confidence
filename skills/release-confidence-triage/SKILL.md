---
name: release-confidence-triage
description: Triages a release question end to end - scores the risk of a Jira version, traces the Confluence page that recorded the decision behind it, and names who owns the area in Jira - using the three Ship Confidence tools in order.
allowed-tools: get-release-risk trace-decision find-owner
---

# Release confidence triage

Use this skill when someone asks whether a release can ship, why a release is
risky, who decided a policy, or who owns a part of the codebase.

## Order of work

1. **Score the release.** Call `get-release-risk` with the project key and the
   version name. Read `score`, `level`, `verdict`, `factors` and `totals`.
2. **Trace the decision** behind the biggest factor. Take the wording of that
   factor (for example "rollback policy") and call `trace-decision`.
3. **Name an owner** for the area the factor touches. Call `find-owner` with a
   component, label or path fragment such as `billing/invoice`.
4. Answer with the score first, then one short line per factor that links the
   Jira issue, the Confluence quote and the owner.

## Reading the results

- `level` is `low`, `medium`, `high` or `critical`. Quote the `verdict` as the
  recommendation; it already names what to do.
- Every factor carries `evidence` links. Never report a factor without its link.
- `limitations` lists what the data cannot prove (truncated issue lists, a
  missing version start date, an already released version). Repeat the relevant
  limitation instead of filling the gap with a guess.
- `trace-decision` returns `relevance` between 0 and 1. Treat anything below 0.4
  as a weak match and say so. Quote `quote` verbatim with `url`.
- `find-owner` returns a `score` per candidate. Above 0.6 is a strong owner;
  below 0.3 say that ownership is unclear and show the issues you found.

## Handling errors

Every tool returns `{ "status": "error", "error": { "code", "message", "retryable" } }`.

- `invalid-input`: fix the argument (project key format, version name spelling)
  and call again once.
- `not-found`: the version or repository does not exist. Ask for the exact name;
  do not invent one.
- `permission-denied`: the app is missing a scope or the app is not installed on
  this site. Tell the user which product is blocked.
- `rate-limited`: wait, then retry once. Do not loop.
- `upstream-failure`: report the message; do not retry more than once.

## What not to do

- Do not answer a decision question from memory: an answer without a Confluence
  quote is not a traced decision.
- Do not add factors the tool did not return, and do not recompute the score.
- Do not claim an owner when the report says ownership is unclear.
