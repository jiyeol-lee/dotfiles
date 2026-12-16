---
name: pull-request
metadata:
  user-invocable: true
  agent-invocable: true
  workflow-invocable: true
description: Open or update a draft PR for a ready change. Use at publication, including after ordinary implementation or in an authorized workflow. Not for planning alone, review comments or mentions of a future PR.
---

# Pull request

In under a minute, a reviewer should understand why the change matters, what changed in behavior and what evidence supports it.

## Steps

1. **Check the branch.** It is not `main` or `master`.
2. **Commit what is left.** This is a fallback: work is normally committed as each unit lands. If files you changed for this task are still uncommitted, commit them. Leave edits you did not make out of the commit.
3. **Push** with `git push -u origin HEAD` when the branch is missing from the remote or behind it. A request to open the PR covers this push, so do not ask for it separately.
4. **Read `git diff <base>...HEAD`.** Summarize the change by behavior, not by file. Gather the verification evidence for the commit being published.
5. **Follow the repository template** at `.github/pull_request_template.md` or `pull_request_template.md` when one exists. Keep its structure and headings. Only if neither exists, read and use the [fallback PR template](./references/fallback.md).
6. **Open it as a draft** with `gh pr create --draft --assignee @me`, titled in Conventional Commits form: `type(scope): subject`. Add `--base <branch>` only when the user or the calling skill names a base branch. Otherwise leave the base to the repository default. Update an existing PR with `gh pr edit` instead.

## Output

PR link that you created or updated.
