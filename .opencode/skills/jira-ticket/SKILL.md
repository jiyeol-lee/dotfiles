---
name: jira-ticket
description: Creates or updates Jira work items (tickets) via the Atlassian CLI (acli), for work already done on a git branch, for work not yet started, or to edit an existing ticket's fields. Use when asked to "create a jira ticket", "make a jira issue for this branch", "file a ticket for my changes", "create a ticket for work I'm about to do" or "for this plan", "update a jira ticket", "edit an existing jira issue", "update the ticket to reflect my changes", or "change a ticket's summary/description/assignee".
---

## Quick Start

This skill handles three flows:

- creating a ticket for work already done
- creating a ticket for planned work
- updating an existing ticket.

Dispatch to the single reference file matching the request — each one adds only the steps unique to its own flow.

## Dispatch

| Intent                                                                                                        | Read                               |
| ------------------------------------------------------------------------------------------------------------- | ---------------------------------- |
| Create a ticket for work already done on this branch (derive from `git log`/`git diff`)                       | `references/create-after-work.md`  |
| Create a ticket for planned/upcoming work (derive from a user-provided description, no diff yet)              | `references/create-before-work.md` |
| Update/edit an existing ticket — before or after the work — including summary, description, type, or assignee | `references/update-ticket.md`      |

**In EVERY flow, also read `references/acli-mechanics.md`**. It holds the authoritative flag table, the operation-specific JSON payload workflow, the `/tmp/agentic-coding-tool` temporary-file and writer-delegation workflow, the ADF description format, cleanup rules, and the reporting contract.

If the request is ambiguous between create and update (e.g., "log this in Jira" with no indication whether a ticket already exists), ask the user whether they want to create a new ticket or update an existing one before proceeding.

## Preflight (run once, before dispatching)

Before doing anything else, confirm `acli` is installed and authenticated by running `acli jira auth status`. If `acli` is not found, or the account is not authenticated, **STOP immediately**.

## Project Key and Work Item Type (create flows only)

For both create flows, prompt the user for the Jira **project key** (e.g., `TEAM`, `PROJ`), provided options from `acli jira project list --recent` and the **work item type** (e.g., `Task`, `Story`, `Bug`, `Epic`) fresh every run. Do NOT read these from a config file or reuse values from a previous run.

## Constraints (apply to every flow)

- ALWAYS draft the summary/description (or the specific fields being changed) and get explicit user approval before calling `create`, `edit`, or `transition` — never act first and ask afterward
- ALWAYS assign the ticket to me on creation, using the `Email:` value printed by the `acli jira auth status` preflight, and never change the assignee unless the user explicitly requests it. Never use `@me`: acli resolves it to an OAuth app account that Jira rejects as an assignee.
- NEVER phrase a ticket's summary/description as a past-tense changelog — always as a forward-looking task specification (imperative/future mood), even when the source material is already-completed work
- Put all create/edit field values, including the summary and creation assignment to the preflight email, in an operation-specific payload derived from the respective `--generate-json` template. Pass it via `--from-json`, not inline field flags.
- If the active agent cannot write or remove files, delegate those file operations as specified in the shared mechanics. Remove payload files before reporting success or any terminal write failure.
- If `acli` returns an unknown-flag or usage error, STOP and report it to the user verbatim. NEVER run `--help` or any other probe to recover. The prescribed `create --generate-json` and `edit --generate-json` template calls are the only discovery exception, not error-recovery probes.
- NEVER include in the ticket like "Keep linting, type checks, formatting checks, and tests passing" or "Make sure CI passes" — these are standard expectations, not work items. Only include work that is specific to the branch or plan.
