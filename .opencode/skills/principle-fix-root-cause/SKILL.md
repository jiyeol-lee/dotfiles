---
name: principle-fix-root-cause
description: Trace incorrect behavior to its cause and repair the responsible path. Use from the first symptom when investigating or fixing a defect. Not for reporting incidental risk, reading to explain or tracing a hypothetical.
metadata:
  user-invocable: true
  agent-invocable: true
  workflow-invocable: false
---

# Fix Root Causes

Fix the fault, not the place where it surfaced. The root cause is the first place the system did something it should not do, or failed to handle a state it should handle.

- Reproduce first. Ask "why" until the answer is a wrong decision in the code. When stuck, instrument and read the actual state.
- Ask whether the state that triggered the symptom is legitimate. If it is, handle it where the code broke. If it should never exist, a check there hides the bug, so find what produced it. Guards, retries, swallowed errors, clamped values, and discarded state are the usual ways to hide a bug.
- Fix the pattern, not the instance. Find every place with the same fault.
- If the deciding fact took a deep dig, propose the cheap, always-on signal that would have shown it at first look.
