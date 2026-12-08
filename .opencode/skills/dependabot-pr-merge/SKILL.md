---
name: dependabot-pr-merge
description: Checks every open Dependabot pull request for breaking changes and regressions, approves and merges the safe ones one at a time, rebasing any that fall behind the default branch, and reports the ones held back with the reason. Not for dependency upgrades done by hand or pull requests people wrote. Use when the user asks to go through Dependabot pull requests, such as "merge the dependabot PRs", "check if the dependabot PRs are safe to merge", or "clear the dependabot backlog".
---

# Dependabot PR merge

You own the Dependabot queue until every open Dependabot PR is merged or held with a reason. The request authorizes, for Dependabot PRs only: approving, rebasing onto the default branch and force-pushing with `git push --force-with-lease`, and merging each PR judged safe. It is the merge go-ahead unless the user also says to pause first.

It does not authorize: merging with `--admin` or bypassing a required check or review, closing a PR, changing code to absorb a breaking change, or pushing to the default branch. A PR that needs any of these is held.

## Steps

1. **List the queue.** `gh pr list --author app/dependabot --state open --json number,title,headRefName,headRefOid,mergeStateStatus,reviewDecision`. Read the repository's allowed merge methods with `gh repo view --json squashMergeAllowed,mergeCommitAllowed,rebaseMergeAllowed`.
2. **Assess each PR** and give it a verdict of `SAFE` or `HOLD`, with evidence. For more than three PRs, run a coverage pass of the `swarm` skill instead, with one read-only worker per PR and the checks below as its brief.
   1. **Scope.** From the PR body and `gh pr diff`, name each package, its old and new version, and whether the repository depends on it directly or only through another package. Hold if the diff touches anything other than manifests and lockfiles, or bumps packages the title does not name.
   2. **Changelog.** Read the release notes for every version between the old and the new one, not only the newest: the notes in the PR body, then the upstream changelog or GitHub releases when the body truncates them. List each breaking change, removal, deprecation, and change to the required runtime, engine, or peer versions, and each security fix.
   3. **Impact.** For each item from the changelog, find where the repository uses the affected API, with grep for direct dependencies, and `yarn why <package>` or the ecosystem's equivalent for indirect ones. A breaking change the repository does not touch is not a reason to hold, but name the search that shows it.
   4. **Checks.** Every required check passes on the PR's current head. If CI does not build and test the code that uses the package, run the repository's build and tests locally on the head.
   5. **Verdict.** `SAFE` when the scope is clean, no listed change affects the repository's usage, and the checks pass. Otherwise `HOLD`, naming the change or failure and what would unblock it. A major version bump is `SAFE` only with impact evidence for each of its breaking changes.
3. **Order the merges.** Lowest risk first: patch bumps before minor bumps before major bumps, and build or CI tooling before runtime code. Merge one at a time, because each merge leaves the rest behind the default branch.
4. **For each `SAFE` PR, in order:**
   1. **Bring it up to date** if `mergeStateStatus` is `BEHIND`. Rebase the branch onto `origin/<default>` locally and push it with `git push --force-with-lease=<branch>:<old-head-sha> origin HEAD:<branch>`. Do not ask Dependabot to rebase; it is too slow. If the rebase conflicts only in the lockfile, take the default branch's lockfile and regenerate it with the package manager, such as `yarn install` for a direct dependency or `yarn up --recursive <package>` for an indirect one, then continue the rebase. Hold the PR if the rebase conflicts outside the lockfile, or if the regenerated lockfile changes packages beyond the bump.
   2. **Wait for the checks** on the new head. A result on an earlier head does not count. Hold the PR if a check fails because of the bump. If it fails for a reason unrelated to the bump, such as a flaky test, rerun it once, then hold.
   3. **Approve** with `gh pr review <n> --approve --body "<one line: what the changelog and checks showed>"`.
   4. **Merge** with `gh pr merge <n> --<method> --match-head-commit <sha>`, using an allowed method and the head SHA the checks ran on. Confirm the PR shows `MERGED`.
   5. **Re-read the queue state** before starting the next PR.
5. **Leave held PRs open** and untouched. Assess and merge the rest first, then report every held PR.

## Reply

Every reply includes these sections:

- **Merged**: one row per PR: its link, the package and versions, the head SHA merged, and the one-line reason it was safe.
- **Held**: one row per PR: its link, the package and versions, the change or failure that blocked it with a link to the changelog entry or check, and what would unblock it.
- **Rebased**: each PR that was rebased, with its old and new head SHA.
