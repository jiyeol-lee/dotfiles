---
name: principle-prove-it-works
metadata:
  user-invocable: true
  agent-invocable: true
  workflow-invocable: false
description: Check the real artifact, not just a build or self-report. Use before choosing checks, implementing or verifying behavior, checking regressions, measuring, calculating, relying on a result or claiming success. Also use for recommendations, feasibility and risk assessments. Not for sourced explanation alone.
---

# Prove it works

**Verify against the real artifact.** Run the feature, read the actual value and inspect the diff. A proxy, a self-report or "it compiles" cannot establish that the feature works.

- Run the relevant unit, integration or end-to-end checks for the change and nearby behavior. Compare with the baseline where needed to distinguish regressions from existing failures.
- Check that a process is running directly, not through state derived from it.
- Verify on the surface where the problem was reported or the feature is used, such as the CLI, the endpoint, or the UI. A unit test shows branch behavior, not that the reported problem is gone.
- A verdict that an approach works or has no blockers names what backs it. After only reading code, say "no blocker found in <what you read>" and name the build, import, or run that would settle it. After running it, say what you ran and what it showed, and limit the verdict to what the run covered.
- A delegate's report is a claim. Read its diff or artifact before you repeat it.
- When verification fails, suspect the observation method before the system. When something passes too easily, suspect the measurement before the result.
- An inconclusive check or a check on a different surface is not a pass. Say which it was.
- The strongest proof is a script that reruns the same comparison. Keep its output where the user can rerun it instead of trusting your word.

Distinguish implemented, tested and verified. Report what you checked, what passed, what failed and what remains unverified.
