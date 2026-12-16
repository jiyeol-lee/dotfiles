---
name: principle-redesign-from-first-principles
description: Reconsider the design around a new requirement. Use before choosing an approach or assertions when integrating new or changed behavior into existing work, even a small follow-up, or replacing a design whose assumptions failed. Not for restoring the existing contract alone.
metadata:
  user-invocable: true
  agent-invocable: true
  workflow-invocable: false
---

# Redesign From First Principles

When integrating a change, don't bolt it onto the existing design. Redesign as if the requirement had been a foundational assumption from the start.

- Read all affected files and understand the current design
- Ask: "if we were writing this from scratch with this new requirement, what would we build?"
- Propagate the change through every reference: types, docs, examples, rationale sections
- Think about the whole redesign, then deliver it incrementally

This is the method for preserving option value when integrating changes into an existing design.
