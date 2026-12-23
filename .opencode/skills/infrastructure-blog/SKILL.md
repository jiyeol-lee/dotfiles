---
name: infrastructure-blog
metadata:
  user-invocable: true
  agent-invocable: true
  workflow-invocable: true
description: Use when user says "write a infrastructure blog" or similar.
---

# Infrastructure blog

Write for teammates who need to understand the change without reading the implementation thread. Use the requested medium. For a new post, choose a short title that names the change. For a targeted revision, preserve the rest of the document.

1. **Gather the evidence.** Start with the user's notes and decisions. Check available pull requests, deployment records, tests and Jira issues. Distinguish proposal, merge, deployment and actual activation. Use the date of the event you describe. Never invent a rationale, link, date or passing check.
2. **Select the details that matter.** Keep decisions that explain the final behavior and constraints that affect readers. Omit one-off troubleshooting, temporary checks and implementation diaries. Place material limitations next to the claim they qualify. Skip a separate backlog or “What remains” section unless requested.
3. **Write and verify.** Follow the structure below. Use specific headings and short paragraphs. Check the dates, links and scope against the evidence. Keep credentials, tokens and private identifiers out of examples. Drafting does not authorize publishing. When editing a saved draft, reopen it and verify the content and publication state.

## Post structure

Use these sections in order. Adapt the headings to the subject. Omit a section that has no relevant content.

### Goal

Start directly with the intended outcome, who needs it and why. Give the problem enough context to make the goal meaningful. Keep Jira references, implementation details and achieved results out of this section.

For example, “Give engineers individual read-only access to PostgreSQL so a connection log can identify who signed in. A shared account leaves the same name in every entry.”

### What changed for readers

Explain what people do differently and what stays the same. Use a practical heading such as “Where to connect”. A short table can show how behavior differs by environment or role. Link to the runbook for detailed steps.

### What we decided and why

Lead with each decision in bold. Explain the constraint or trade-off that drove it and the resulting behavior. Link the relevant PR where it explains the choice. Describe what shipped and distinguish any earlier proposal that readers might mistake for the final design.

### Rollout

Show when and where the change took effect. Explain why the rollout followed that order. Use one row per meaningful milestone, with the time zone when it matters. Link each PR by repository and number. Label future dates as planned.

| Date | Environment | What changed | Pull request |
| ---- | ----------- | ------------ | ------------ |

### What we tested

For each important claim, give the scope, action and observed result. Include expected rejections, compatibility checks and direct evidence of the goal where available. A successful deployment alone cannot establish runtime behavior. Say what remains unverified when it affects the conclusion.

### Jira tickets

End with the primary ticket linked by key and title. Group other directly relevant tickets by purpose. Keep all Jira links here, with no closing recap or unrelated engineering work after them.
