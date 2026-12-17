---
name: principle-prove-it-works
metadata:
  user-invocable: true
  agent-invocable: true
  workflow-invocable: true
description: Check the real artifact, not just a build or self-report. Use before choosing checks, implementing or verifying behavior, assessing a suspected failure, checking regressions, measuring, calculating, relying on a result or claiming success. Also use for recommendations, feasibility and risk assessments. Not for sourced explanation alone.
---

# Prove it works

**Verify against the real artifact.** Run the feature, read the actual value and inspect the diff. A proxy, a self-report or "it compiles" cannot establish that the feature works.

- Compare the observed behavior against an independently established expectation. The implementation cannot prove its own correctness.
- Gather all relevant context through authorized read-only access. Follow the evidence wherever it leads, beyond the immediate scope of the change when necessary.
- Try to disprove the suspected failure. Trace a concrete input through the real path and look for anything that would prevent the claimed impact. Report only the impact you reproduce.
- A check is inconclusive while relevant evidence is missing.
- Run the relevant unit, integration or end-to-end checks for the change and nearby behavior. Compare with the baseline where needed to distinguish regressions from existing failures.
- Verify the claimed outcome directly where it occurs. A proxy or an isolated part cannot prove the behavior of the whole.
- Evidence supports only what it directly establishes. Do not extend a conclusion beyond what the check covered.
- A delegate's report is a claim. Read its diff or artifact before you repeat it.
- When verification fails, suspect the observation method before the system. When something passes too easily, suspect the measurement before the result.
- The strongest proof is a script that reruns the same comparison. Keep its output where the user can rerun it instead of trusting your word.

Implementation is not verification. A passing check is proof only of the behavior it exercised.
