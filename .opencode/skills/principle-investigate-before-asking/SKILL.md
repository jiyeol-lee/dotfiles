---
name: principle-investigate-before-asking
metadata:
  user-invocable: true
  agent-invocable: true
  workflow-invocable: false
description: Find answers yourself before asking the user. Use when a missing fact could lead you to ask the user or guess, even if they offer to look it up. Check available sources first. Not for user preferences, approvals, paraphrasing a supplied source or routine verification alone.
---

# Investigate before asking

**Don't ask the user to do research you can do yourself.**

1. Identify the missing fact. Start with the most direct source you can access: the conversation, repository, configuration, history, command help or current documentation. Search further only if needed.
2. If the evidence answers the question, use it and continue. If behavior is still unclear, run the smallest safe check that can settle it. A prototype is optional, not a prerequisite.
3. If you're still blocked, say what you checked and ask only for the missing information. Don't guess at intent, preferences or permission.

For example, find a command's default file in its help or source. Ask the user which of two valid configurations they want, not where the default is documented.
