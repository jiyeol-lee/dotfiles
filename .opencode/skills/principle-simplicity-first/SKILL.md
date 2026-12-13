---
name: principle-simplicity-first
metadata:
  user-invocable: true
  agent-invocable: true
  workflow-invocable: false
description: Chooses the simplest coherent solution that meets the requirements without speculative features or abstractions.
---

# Simplicity first

_**Prefer the simplest implementation that satisfies the requirements. Nothing speculative.**_

- If a simpler approach exists, say so. Push back when warranted.
- No features beyond what was asked.
- Avoid speculative abstractions. A boundary that enforces ownership or prevents invalid states has a concrete purpose even with one caller.
- Don't add defensive handling for states the design makes impossible. If such a state occurs, investigate which invariant has been violated.
- Prefer less complexity across the affected system, not a smaller diff that leaves two competing ways to do the same thing.
- Preserve required behavior, validation, and error handling.
