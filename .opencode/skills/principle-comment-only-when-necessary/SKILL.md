---
name: principle-comment-only-when-necessary
metadata:
  user-invocable: true
  agent-invocable: true
  workflow-invocable: false
description: Keep only code comments that explain something the code cannot. Use before writing, reviewing, editing or deleting a code comment, including removing code with its explanation. Reading a file containing comments or replying to review feedback alone does not count.
---

# Comment only when necessary

Prefer clearer code. Add a comment only when a maintainer needs context the code cannot convey, such as why an external constraint rules out the obvious approach.

- Read existing comments before changing or removing them. When code changes, update or remove the comments it affects.
- Do not leave ticket keys such as ABC-1234 in comments.
- A comment that excuses a workaround points at a possible defect. Trace it before changing behavior. If fixing it is outside scope, flag it rather than silently expanding the task.
- A comment that guards a constraint, such as "do not remove" or "keep in sync with X", should become a type, test, or check wherever one can enforce it.
