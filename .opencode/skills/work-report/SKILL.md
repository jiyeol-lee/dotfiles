---
name: work-report
metadata:
  user-invocable: true
  agent-invocable: false
  workflow-invocable: false
description: Reports what the user did on a day, a list of days, or a date range as a short bullet list built from their T3 Code threads. Not for a status update on the current task. Use when the user asks what they did or worked on in a period, such as "summarize what I did yesterday", "report for Tuesday", "what did I do this week", or "summarize Tue to Thu".
---

# Work report

Read the user's T3 threads for the requested days and write a bullet list describing what changed.

## Steps

1. **Fix the window and the grouping.** Run `date` for today's date and local timezone. Turn the request into local calendar days, and each day into a UTC range for comparing timestamps. "Today" includes work up to now. The way the user names the days sets the grouping:
   - **A range** ("Tue to Thu", "Tue-Thu", "this week", "the last 3 days"): one combined list for the whole range.
   - **Separately listed days** ("Tue, Wed, and Thu"): one list per day.
   - **A single day** ("yesterday", "Tuesday"): one list.
2. **List threads.** Call `t3_thread_list` with `allProjects: true` and `includeSubagents: false`, paging until threads end before the window. Skip the thread you are running in.
3. **Keep threads with real activity in the window.** `updatedAt` is not proof:
   - Many threads sharing one `updatedAt` to the second were touched in bulk, not worked on.
   - Settling or snoozing a thread also moves `updatedAt`.
   - Count a thread only when a run's `requestedAt`, or a user or agent message, falls inside the window.
4. **Read each kept thread** with `t3_thread_read`, newest first, using `beforePosition` to page back until you reach messages older than the window. Skim with `maxCharsPerItem` around 300. Then reread in full each user message and each final agent report inside the window, using `itemId`. Those two say what was asked and what happened.
5. **Place each event.** Use the time of the message that reports the event, not the thread's creation time.
   - **Per-day lists:** a thread can span days. A PR opened Monday and merged Wednesday goes under both days: opened on Monday, merged on Wednesday.
   - **Combined list:** one bullet per piece of work, stating where it ended up in the range, such as "Shipped X" rather than "opened X" and later "merged X".
6. **Group related work within each day or combined range.** Collect everything about the same feature, fix, or decision across threads, repositories, PRs, and tickets. Keep unrelated work separate even if it happened in the same repository.
7. **Write the report** in the format below. Before sending, check every PR action for a direct link and a concrete outcome. Remove routine verification details.

## Format

- **Per-day lists:** one block per day, headed `**Ddd (Mon D)**`, oldest day first. Mark today as `**Thu (Dec 3, today)**`.
- **Combined list:** one block headed with the range, such as `**Tue to Thu (Dec 1 to 3)**`. Order the bullets by how much each piece of work mattered, not by date.
- Keep useful labels such as "Phase 0" and "Phase 1" in plain text. Do not bold or italicize the opening words of a paragraph, bullet, or sub-bullet.
- Give each piece of work one top-level bullet. State the overall outcome in plain words. For a review across repositories, summarize the feature and the review verdict once, then give each repository's findings or PR decisions in sub-bullets.
- Link every PR as `[PR #1234](<PR URL>)` and every Jira ticket as `[Jira XXX-1234](<ticket URL>)`. Put shared tickets on the parent bullet.
- Whenever you report opening, reviewing, approving, merging, closing, or otherwise acting on a PR, link that PR in the same bullet and say what changed or what blocked approval. Link each PR individually, even when several share an action or appeared on an earlier day. Skip counts and summaries that only repeat the actions.
- Use direct URLs from the threads or linked records. Match PR numbers to their repositories. If you cannot establish a URL, report the underlying work without an unlinked PR action or ticket key.
- Keep each sub-bullet to one line. Include only useful details such as a decision and its reason, a finding, feedback, or a follow-up.
- Name people by first name when they reviewed, approved, proposed, or gave feedback.
- Omit test counts, passing checks, and routine verification. If testing exposed a blocker or changed a decision, describe the failure, its impact, and what resolved it or remains open.
- Leave out review rounds, rebases, recordings, cleanups, and explanations unless they changed the outcome.
- Work still running stays in its bullet, such as "a Gemini 4 Neon check is still running". Don't add a separate open-items section.
- In per-day lists, a day with no activity gets one bullet: "No activity in threads."
- If the user adds items from outside the threads, put them under the day they name, in the same style.

Example of the target style:

```markdown
**Tue (Dec 15)**
- Prepared develop and staging for IAM database access. [Jira INF-1072](https://keends.atlassian.net/browse/INF-1072)
  - Merged `foundation-db` [PR #580](https://github.com/KeenStrategy/foundation-db/pull/580) to activate IAM authentication during each environment's next maintenance window.
  - Merged `org-security` [PR #434](https://github.com/KeenStrategy/org-security/pull/434) to provision 66 PostgreSQL roles in develop.
- Read Loic's proposal to rework the reports and report panels contracts.
  - He proposed a separate library for contracts. Scott said `lib-core` exists to be that single place.

**Thu (Dec 17)**
- Requested changes on [PR #5377](https://github.com/KeenStrategy/web-mida/pull/5377) because clicking Radio in a stacked chart opened TV's data. [Jira KPC-9586](https://keends.atlassian.net/browse/KPC-9586)
```

## Reply

The reply is the report itself, with no preamble. After it, add at most one line, and only when needed: which days had no threads, or that work outside T3 threads, such as meetings or Slack, isn't included.
