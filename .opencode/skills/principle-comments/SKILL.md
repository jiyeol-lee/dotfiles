---
name: principle-comments
metadata:
  user-invocable: true
  agent-invocable: true
  workflow-invocable: false
description: Keeps code comments accurate and limited to information an engineer cannot infer from the code.
---

# Comments

Add a comment only when another engineer could not understand the code without it. If the code is clear on its own, leave the comment out.

- When code changes, update or remove the comments it affects.
- Do not leave ticket keys such as ABC-1234 in comments.
- A comment that excuses a workaround points at a possible defect. Trace it before changing behavior. If fixing it is outside scope, flag it rather than silently expanding the task.
- A comment that guards a constraint, such as "do not remove" or "keep in sync with X", should become a type, test, or check wherever one can enforce it.
