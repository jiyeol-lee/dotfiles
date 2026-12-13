---
name: authoring-skills
metadata:
  user-invocable: true
  agent-invocable: false
  workflow-invocable: true
description: Creates and maintains skills, principles and language guidelines with distinct responsibilities and consistent instructions.
---

# Authoring skills

You own the skill's voice and its place among the others. Keep only prose that changes a decision. Tell the agent what to do, and explain why only when the rule is confusing without a reason.

## Steps

1. **Pick the kind.** Identify the work the skill owns and the point at which it applies.
   - Tool skill: one step done well, such as `arena` or `worktree`.
   - Workflow skill: a multi-step job with its own authority or exit condition, such as `autopilot` or `hillclimb`. It triggers on the request that grants that authority or names that exit condition. State exactly what the request authorizes.
   - Principle: one rule for one kind of decision, named `principle-<name>`. It triggers on the moment that decision comes up. It never grants or takes away authority.
   - Language guideline: conventions for one language or tool, in `skills/language-guidelines/references/<language>.md`. Add to the existing reference for that language, or create one and list it in the `language-guidelines` skill. Give each rule a "Do it like this" and a "Not like this" code example, and keep it generic, not tied to one project.
2. **Check for overlap.** Compare the purposes and global routing rows of related skills. Extend an existing skill if it owns the same work. Different responsibilities can apply at the same time.
3. **Write the body.** Steps a reader can follow in order. Point at other skills by name instead of restating them, except that a principle never names another principle. When a rule could be enforced by a permission, lint, type, test, or script instead of prose, enforce it there. A tool or workflow skill ends with a section that names the sections every answer must include.
4. **Separate purpose from activation.** Write only what the skill does in `description`. Under `metadata`, set `user-invocable`, `agent-invocable` and `workflow-invocable` to explicit booleans. Put the trigger and any easily confused non-match in the global `AGENTS.md` "Use when" table. Distinguish manual user selection from a typed request. Update affected rows on renames and removals. If the table is outside the authorized scope, show the proposed row in the reply instead of editing it or putting the trigger in the description.
5. **Wire it in.** Keep availability separate from initiation. Do not change `opencode.jsonc` permissions to control who initiates a skill. A denial can block manual user selection too. Report missing access separately and update references to old names.
6. **Validate.** Check that the frontmatter `name` matches the directory, the description contains only the purpose, the metadata agrees with the routing row and every referenced file exists. For a live OpenCode installation, verify `opencode reload` succeeds and `opencode debug agents` shows the intended permissions. Report any checks outside the authorized scope as not run.
7. **Test it in `~/dev/agent-harness-evals`.** Add or update a scenario whose `checks.md` says when the skill should load and which near miss must not, then run the scenarios the change touches with `go run ./run -s <ids> -n 3`. Skip it for wording-only changes.
8. **Ship it** the way the repository ships changes: the `pull-request` skill, or a direct commit where the repository commits to its default branch.

When a workflow keeps coming up and no skill captures it, propose a new skill.

## Reply

Every reply includes these sections:

- **Skill**: what it does, and its kind.
- **Overlap**: the near misses checked in step 2, and why each one does not own this.
- **Design decisions**: the choices that shaped it, with reasons.
- **Validation**: the checks from step 6, and the eval result when step 7 ran.
