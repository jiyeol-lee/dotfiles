---
name: reflect
disable-model-invocation: true
metadata:
  user-invocable: true
  agent-invocable: false
  workflow-invocable: false
description: Identify recurring mistakes and propose durable improvements. Manual selection in the interface only. Never load from a typed prompt, a mistake, a retrospective question or another workflow.
---

# Reflect

Find recurring failure modes and propose the strongest practical prevention. Manual user selection authorizes exporting this session and delegating read-only reviews, not making edits. Stop early if there is no durable lesson. Following every skill does not rule out a flaw in the system.

## Steps

1. **Export the transcript.** Run these two commands as written. The shell fills in `$OPENCODE_SESSION_ID` with this session's ID:
   - `mkdir -p "/tmp/agentic-coding-tool/reflect-$OPENCODE_SESSION_ID"`
   - `opencode session export "$OPENCODE_SESSION_ID" > "/tmp/agentic-coding-tool/reflect-$OPENCODE_SESSION_ID/session.json"`
2. **Review in parallel.** Delegate four reviews in one message, each told to change no files, each with the transcript path and one lens:
   - Corrections: where the user corrected the agent, rejected work, or repeated an instruction.
   - Tooling: commands that failed, permissions that blocked, and tools used the wrong way or the slow way.
   - Missed triggers: a skill that should have loaded and did not, one that loaded when it should not have, or a skill step that was skipped or missing.
   - Structure: ownership, interfaces, stale examples or duplicate paths that made the mistake easy.

   Ask each reviewer to quote the evidence, identify the cause and propose a way to prevent recurrence. What would fail if the next agent repeated the mistake?
3. **Synthesize.** Merge findings with the same cause. Check the affected artifacts. If an agent ignored an existing rule, do not repeat the rule or dismiss the incident. Look for a stronger safeguard.
4. **Choose prevention in this order.** Explain why an earlier option is insufficient before relying on a later one. A structural fix belongs in Accepted when justified, not automatically in Backlog.
   1. **Eliminate the mistake by design.** Give each piece of state one owner and each task one supported path. Hide internals so the wrong import fails. Replace hand-synced lists with one source of truth. Retire obsolete paths and dead examples that agents might copy, respecting compatibility and scope.
   2. **Enforce the invariant.** Use types that cannot represent the bad state. If incorrect code still compiles, propose a lint or CI check with an error naming the correct file, type or function. For widespread existing violations, reject only newly introduced ones.
   3. **Test observable behavior.** Show the test fails when the behavior breaks and passes when only internals change. Repair or replace misleading tests. Remove redundant tests only if meaningful coverage remains.
   4. **Reserve prose for judgment.** Documentation and agent rules are last because skipping them causes no automatic failure. For a genuine judgment call, put purpose and timing in `description`, initiation in metadata and procedure in the body.
5. **Present and wait.** Show the evidence, target, before and after, and verification for each proposed change. Do not edit without approval.
6. **Apply only approved changes.** Use `authoring-skills` for skill, principle, language-guideline or routing edits. For code, tests or enforcement changes, follow the appropriate engineering rules. Verify the result against the original failure mode.

## Output

Every report includes these sections:

- **Accepted**: proposed changes with evidence, prevention level, target, before and after, and how to verify them. Accepted does not mean authorized.
- **Rejected**: each dropped finding with its reason.
- **Backlog**: deferred work, what blocks it and what would unblock it.
