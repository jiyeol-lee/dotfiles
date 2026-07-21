# Create a Ticket for Planned/Upcoming Work (from a description)

## Workflow

1. **Preflight (flow-specific)**
   - Skip git checks entirely — there is no branch, diff, or commit state relevant to this flow.

2. **Gather the plan**
   - Ask the user to describe the intended work if they haven't already given enough detail: what problem/feature is this, what are the expected pieces of work, any constraints or acceptance criteria.
   - If the description is vague (e.g., "make a ticket for the auth refactor" with no further detail), ask a follow-up question before drafting — do not invent scope that wasn't given.

3. **Draft the ticket**
   - **Summary**: one concise, imperative-mood line stating the work to be done, derived from the user's plan/description. Put the approved wording in the JSON payload, not an inline shell argument.
   - **Description**: a short structured write-up covering an `Overview` (one or two sentences on what should be done and why) and a `Changes` bullet list (the pieces of work to complete, summarized from the plan). This content is naturally already future-oriented since the work hasn't happened yet.
   - Present the drafted summary + description to the user in plain readable form and **wait for explicit approval — do not create the ticket until the user explicitly approves**. Allow the user to request edits before proceeding.

4. **Create the ticket (only after explicit approval from step 3 — never before)**
   - Obtain the `acli jira workitem create --generate-json` template. Follow the shared file workflow to write a complete create payload containing the selected project and type, approved summary, embedded ADF description, and assignment to the `Email:` value from `acli jira auth status` using the generated schema. Include the shared Bug-only attribute when applicable. Resolve a unique timestamped path before writing and use that same path in the command and cleanup:
     ```
     acli jira workitem create --from-json "/tmp/agentic-coding-tool/jira-ticket-<timestamp>.json" --json
     ```

5. **Clean up** — remove the payload file with the file tool or delegated generator agent. If `create` fails, preserve its raw output, remove the file, and only then report the failure.

6. **Report**
   - Use the issue key parsed from the create `--json` output for reporting.
   - Compose the URL as `https://<site-domain-from-acli-jira-auth-status>/browse/<ISSUE_KEY>` — this is the only way to produce the URL, since `acli jira workitem view <ISSUE_KEY> --web` prints no URL to parse.
   - On success, open the ticket in the browser with `acli jira workitem view <ISSUE_KEY> --web` — always, by default, without asking. That call takes `--web` only, opens a browser tab, and prints no output; its silence is not a failure. Never open the browser on failure.
   - Then follow the reporting contract in the shared mechanics (see `## Reporting`): on success emit only the URL and nothing else — opening the browser is an action, not report content, and adds nothing to the output; on failure emit the full root-cause report instead of a URL.

## Example: Full Run

```
> acli jira auth status
✓ Authenticated
  Site: your-org.atlassian.net
  Email: you@example.com
  Authentication Type: oauth

Ask: "What work are you planning to do?" ->
  User: "We need to add pagination to the /users list endpoint. Cursor-based,
  default page size 25, max 100. Also update the API docs."

Ask: "What's the Jira project key?" -> User: "TEAM"
Ask: "What work item type?" -> User: "Story"

Drafted ticket (from the user's plan, no diff involved):
  Summary: Add cursor-based pagination to the /users list endpoint
  Description:
    Overview
    Add pagination to the /users list endpoint so large result sets can be
    retrieved incrementally instead of all at once.

    Changes
    - Implement cursor-based pagination on GET /users
    - Default page size 25, enforce a max of 100
    - Update API documentation to describe the new pagination params

  Do you approve creating this ticket? (yes/no/edit)

> User: yes

> acli jira workitem create --generate-json
  # Use the returned schema for project TEAM, type Story, the approved summary,
  # embedded ADF description, and assignment to you@example.com (the preflight
  # Email). Omit the Bug-only field.
  # Ensure the parent directory exists. Write the complete payload with the file
  # tool or delegated agent to /tmp/agentic-coding-tool/jira-ticket-20260930T120001123456789Z.json.
  # This timestamp is illustrative; resolve a new unique timestamp for each invocation.
> acli jira workitem create --from-json "/tmp/agentic-coding-tool/jira-ticket-20260930T120001123456789Z.json" --json
  { "key": "TEAM-510", ... }

  # Remove /tmp/agentic-coding-tool/jira-ticket-20260930T120001123456789Z.json with the file tool or delegated agent.

  # Success: open the ticket in the browser -- always, by default, no asking.
  # Opens a browser tab and prints no URL; its silence is not a failure.
> acli jira workitem view TEAM-510 --web

https://your-org.atlassian.net/browse/TEAM-510
```

## Constraints (flow-specific)

- Does NOT require a feature branch or any git checks — do not gate this flow on branch state
- If the user's plan description is too thin to draft a meaningful ticket, ask for more detail rather than guessing scope
