---
name: review
metadata:
  user-invocable: true
  agent-invocable: true
  workflow-invocable: true
description: Conduct an independent adversarial review of code, designs, architecture or plans. Use when the user requests a review, a workflow requires one or the primary agent decides independent review is warranted. Only the primary agent invokes this skill. Assigned reviewers perform their review directly.
---

# Review

Try to break it. A finding survives only when a run proves it. Report the findings. Do not apply fixes.

## Frame

Establish the scope and intended behavior from the user's request and available sources. Ask when the intent cannot be established.

## Delegate

Delegate to one or more independent reviewers. Set each subagent's model explicitly.

When using multiple reviewers, run them in parallel.

Rotate through the available model families in round-robin order, starting with a different family from the primary agent. Include the primary agent's family in the rotation.

Give each reviewer the scope, intent and this brief:

> Try to break the change or design. Prove every finding with a run against the real implementation, such as a failing test, reproduction script or command output.
>
> For a design, architecture or plan, build a prototype or probe the existing system.
>
> Report each finding with the exact reproduction steps, expected behavior, observed behavior and impact. Leave out anything you cannot prove. No findings is a valid result.

Give each reviewer an isolated worktree when needed. Never run destructive experiments in the user's checkout.

## Verify

Rerun each reported failure yourself. Keep a finding only when the observed behavior violates the established intent.

Merge findings that share a root cause. Drop anything that cannot be reproduced.

Remove temporary worktrees when finished.

## Output

- **Intent**: what is being reviewed and what it is supposed to accomplish.
- **Findings**: each verified failure, reproduction steps, expected and actual behavior, impact and reviewer credits.
- **Dropped**: rejected findings and why they did not survive verification.
- **Limitations**: anything that prevented complete verification, including unavailable reviewers.

No verified findings is a valid result. Incomplete verification is not a clean review.
