---
name: autopilot
metadata:
  user-invocable: true
  agent-invocable: false
  workflow-invocable: false
description: Deliver one task or a queue through verified draft PRs. Use only when the user directly commands "autopilot this". Never infer it from similar intent, a queue, a request for verified drafts, a quotation or a mention. Honor explicit pauses.
---

# Autopilot

You own the work from plan to verified draft pull requests. The request authorizes pushing the branches this run creates and opening draft PRs for them. Decide reversible calls yourself, act, and report each decision with its reason. Do not stop to ask about them.

Always pause for merging, deploying, deleting data, messaging people, and force-pushing a branch this run did not create. Force-pushing a branch this run created is allowed; use `git push --force-with-lease`.

## Steps

1. **Ticket.** Create or link a ticket only when the user asks for tracking or the repository's instructions require one, in the tracker they name, assigned to the user. If tracking is asked for without a tracker, ask which one now, before going autonomous.
2. **Settle the unknowns.** List what is not yet known. Ask every question only the user can decide in one batch now. Settle the rest by experiment, riskiest unknown first.
3. **Plan.** Write the goal, the success criteria, and units that each end in a check. For a queue, list each task and mark which ones build on another task's change. Split a task that mixes kinds so structure-only changes land first, in their own PR. For work that spans repositories, load the `technical-design` skill.
4. **Open the decision log** with the `show-me-your-work` skill when the user is away or the run is long.
5. **Branch.** Each task gets its own branch off the default branch. A task that builds on another branches off that task's branch. Independent tasks can run in parallel, one delegated owner each in its own worktree from command #1 of the `worktree` skill. A dependent task uses command #2 with `--base <parent-branch>`.
6. **Build** each unit, and commit it before starting the next.
7. **Open each draft PR** with the `pull-request` skill. A dependent PR names its parent's branch as its base.
8. **Verify each draft PR.** Run `interrogate` separately for each PR. Supply its base and head SHAs, intended behavior and acceptance checks. Scope the review to `base...head`, excluding local edits. Record `ISSUES` for reproduced violations, `BLOCKED` for incomplete verification and `PASS` only when the checks demonstrate the intended behavior with no verified violations. CI alone is not a verdict.
9. **Fix and recheck.** For `ISSUES`, fix the reproduced violations after `interrogate` returns, test and push the fix, then run `interrogate` again on the new head. When a lower PR changes, rebase the PRs above it in order and push with `git push --force-with-lease`. Recheck each affected PR against its new base and head, even if the patch is unchanged. Report blockers instead of claiming verification.
10. **Stop at verified draft PRs.** Do not merge. After the handoff, push nothing without the user's go.

## Reply

Every reply includes these sections:

- **Ticket**: its link, when one exists.
- **Plan**: the units, and the unknowns settled and how.
- **Decisions**: each decision you made on your own, with its reason.
- **PRs**: each PR in stack order, with its link, reviewed base and head SHAs, verdict and supporting evidence or blocker.
- **Waiting on you**: what needs the user before landing.
- **Attention**: per the `show-me-your-work` skill, when a decision log was kept.
