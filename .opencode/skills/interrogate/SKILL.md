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

Before framing the review, load `principle-prove-it-works` and `principle-label-claims`. Apply both to the adversaries' checks and your own verdict.

## Steps

1. **Frame.** Review exactly the supplied scope. If none is given, use the diff from the merge base with the base branch through `HEAD`, plus pending changes. Respect limits on delegation and edits. The review scope limits what you judge, not where you look for evidence. Use authorized read-only sources to establish the intended behavior. Cite the source and state what would violate it. If the evidence leaves a product choice open, test what happens without assuming which outcome is right. Before initiating a review yourself, state the reachable sequence the change affects and what could go wrong.
2. **Isolate.** Give each adversary a separate detached checkout named `interrogate-<slug>-<n>` at the reviewed revision. Only when pending changes are in scope, apply the nonempty `git diff HEAD --binary` patch and copy relevant untracked files. Never run repros in the user's checkout.
3. **Delegate** in one message. Give each adversary its focus, path, scope, intent, sources and this brief:

   > Break this change. Write and run repros only inside your assigned checkout. Check the stated intent against its sources. Follow any relevant evidence beyond the brief using authorized read-only access. Try to disprove each suspected failure before reporting it. Reproduce the impact where you claim it occurs. For a design or plan, run a prototype or probe the current tree.
   >
   > Title each failure. Return the directory, inputs, commands, actual output and source for the expected result even when nothing fails. Label each claim measured, sourced, inferred or guess. For unresolved concerns, give the evidence and the missing check or product decision. Leave out speculation, style, naming, structure and risks that need a future change to matter.

4. **Prove.** Inspect the cited sources and rerun each reported failure yourself in the same checkout. Pursue unresolved concerns while a safe check can settle them. Keep only reproduced violations of the stated intent, limited to the impact you demonstrated. Group failures by cause without dropping the proof for each affected surface. Separate unrelated pre-existing issues. Missing evidence or an incomplete review is not a clean result.
5. **Clean up.** Save enough to repeat each repro after cleanup, including any temporary script or fixture it needs. Remove the review's detached checkouts, including when blocked. Discard only the review's temporary changes.

## Output

Label each claim **Measured**, **Sourced**, **Inferred** or **Guess**. Keep a measured result separate from an inferred cause. Every report includes these sections:

- **Intent**: the expected behavior and its source.
- **Checks**: the reviewed revision, sources checked, coverage, results and any blockers.
- **Findings**: give a replay for **each affected surface** under the finding. Show setup, exact commands or steps, observed output, expected result and why the difference matters. Credit the adversaries that found it. Say "no verified findings" when none survive.
- **Open questions**: separate **Concern** from **Product decision**. For a concern, cite the evidence, why proof is blocked and the check that would settle it. For a decision, state the observed behavior and ask which outcome is wanted. Neither counts as a finding.
- **Dropped**: for each adversary, how many findings you dropped and why.
