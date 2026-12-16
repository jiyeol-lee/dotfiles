---
name: interrogate
metadata:
  user-invocable: true
  agent-invocable: true
  workflow-invocable: true
description: Run an independent adversarial review without fixing findings. Primary agent only. Use for an explicit stress test or adversarial review, at autopilot draft verification, or before handing off code or a review when a changed interaction (retries, races, multiple writers, mixed units) could bypass permissions, lose data, mischarge someone or apply a transaction twice. Not for assigned reviewers, future plans, ordinary review alone, an unchanged defect or repeat coverage of the same risk and revision.
---

# Interrogate

Adversaries try to break a change or a design. A finding survives only when a run proves it. Report the findings. Do not fix them.

## Steps

1. **Frame.** Restate the intended behavior and what would violate it. Before initiating a review yourself, state the reachable sequence the change affects and what could go wrong. Respect limits on delegation and edits. Review exactly the supplied scope. If none is given, use the diff from the merge base with the base branch through `HEAD`, plus pending changes. Ask when the intent is unclear.
2. **Isolate.** Give each adversary a separate detached checkout named `interrogate-<slug>-<n>` at the reviewed revision. Only when pending changes are in scope, apply the nonempty `git diff HEAD --binary` patch and copy relevant untracked files. Never run repros in the user's checkout.
3. **Delegate** in one message. Give each adversary its focus, path, scope, intent and this brief:

   > Break this change. Write and run repros only inside your assigned checkout. Exercise the changed behavior on the real surface. For a design or plan, run a prototype or probe the current tree. Return the directory, commands, observed and expected results even when nothing fails. Title each failure. Leave out speculation, style, naming, structure and risks that need a future change to matter. Report any checks you couldn't run.

4. **Prove.** Rerun each finding's command yourself in the same checkout. Keep only reproduced violations of the stated intent. Merge duplicates by cause. Separate unrelated pre-existing issues. Missing evidence or an incomplete review is not a clean result.
5. **Clean up.** Record the evidence, then remove the review's detached checkouts, including when blocked. Discard only the review's temporary changes.

## Output

Every report includes these sections:

- **Intent**: the restatement.
- **Checks**: the reviewed revision, coverage, results and any blockers.
- **Findings**: each verified finding with the command, the output it printed, how it breaks the intent, and the adversaries that found it. Say "no verified findings" when none survive.
- **Dropped**: for each adversary, how many findings you dropped and why.
