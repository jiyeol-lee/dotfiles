# Update / Edit an Existing Ticket (before or after work)

## Workflow

1. **Preflight (flow-specific)**
   - Get the target work item key(s) from the user (e.g., `TEAM-482`). If not provided, ask for it — do not guess or search for "the most recent ticket."

2. **Determine what to change and where content comes from**
   - Ask (or infer from context) which fields need updating: summary, description, type, assignee.
   - If the update is meant to reflect **completed work on the current branch** (after-work), confirm inside a git repo with `git rev-parse --is-inside-work-tree`, determine the base branch (default `main` if `git show-ref --verify --quiet refs/heads/main` succeeds, otherwise `master`, or a user-specified base), and analyze the work with `git log <base>..HEAD --pretty=format:"- %s"` and `git diff <base>...HEAD --stat` (reading the full diff for key files when the stat alone doesn't explain intent) to synthesize the new content.
   - If the update is for **planned/pre-work** changes (before-work), skip git entirely and use the user's own description of the intended work directly as the source content; ask a follow-up question if the description is too thin to draft a meaningful field value.
   - Draft the new value(s) for each field being changed. For summary/description, use the same `Overview` + `Changes` structure (one or two sentences on what should be done and why, then a bullet list of the pieces of work). Put approved field values in the JSON payload, not inline shell arguments. Present the final draft to the user in plain readable form and **wait for explicit approval before calling `edit`.** Allow the user to request edits before proceeding.

3. **Edit the ticket (only after explicit approval from step 2 — never before)**
   - Obtain the `acli jira workitem edit --generate-json` template. Follow the shared file workflow for every edit, even if the description is unchanged. Write an edit-specific payload containing the target selector and only the approved changes using the generated schema. Embed a changed description as ADF and include the shared Bug-only attribute when applicable. Resolve a unique timestamped path before writing and use that same path in the command and cleanup:
      ```
      acli jira workitem edit --from-json "/tmp/agentic-coding-tool/jira-ticket-<timestamp>.json" --json
      ```
   - Put an explicitly requested assignee or type change in the payload using the generated representation. Otherwise omit those fields; creation's self-assignment does not apply to edits.
   - `--yes` skips acli's own confirmation prompt — only pass it after **our own** approval gate (step 2) has already been satisfied; never use it to bypass the user's explicit go-ahead.
   - For a requested bulk edit, use the generated edit schema's supported target selector for multiple keys or JQL. Do not invent selector fields. Only use bulk targeting when the user explicitly asks, and still show the drafted changes and get approval first. If the resulting type varies across targets, use separate payloads so the Bug-only attribute is never sent for non-Bugs.

4. **Clean up**. Remove the payload file with the file tool or delegated generator agent for every edit, including edits without a description. If `edit` fails, preserve its raw output, remove the file, and only then report the failure.

## Status transitions and comments

Change a ticket's status with `acli jira workitem transition`:

```
acli jira workitem transition --key "<ISSUE_KEY>" --status "<STATUS>" --json
```

`<STATUS>` is the target status name, e.g. `"In Progress"` or `"Done"`. Add `--yes` to skip the confirmation prompt, only after the approval gate (step 2) has already been satisfied.

Add a progress comment with `acli jira workitem comment create`. For a long comment, ensure `/tmp/agentic-coding-tool` exists with a dedicated file/directory-capable tool, then write the approved text verbatim to `/tmp/agentic-coding-tool/jira-comment.txt`. If the active agent lacks that tool, pass the exact absolute path and approved comment to a writer-enabled generator agent. Subagents start without context, so do not ask one to infer either value. Pass the file with the existing `--body-file` flag:

```
acli jira workitem comment create --key "<ISSUE_KEY>" --body-file "/tmp/agentic-coding-tool/jira-comment.txt" --json
```

After the command completes, remove `/tmp/agentic-coding-tool/jira-comment.txt` with the file tool or delegated generator agent. On failure, preserve the raw command output, complete cleanup, and only then report. `--body-file` reads the comment from the file; it does not attach or link the local file.

Both a status transition and a comment require the same approval gate as an edit — draft the target status or comment text, get explicit approval, then run the command. A successful transition or comment reports exactly like any other write: see `## Report` below.

## Report

- Compose the ticket URL as `https://<site-domain-from-acli-jira-auth-status>/browse/<ISSUE_KEY>` — this is the only way to produce the URL, since `acli jira workitem view <ISSUE_KEY> --web` prints no URL to parse.
- On success, open the ticket in the browser with `acli jira workitem view <ISSUE_KEY> --web` — always, by default, without asking. That call takes `--web` only, opens a browser tab, and prints no output; its silence is not a failure. Never open the browser on failure.
- Then follow the reporting contract in the shared mechanics (see `## Reporting`): on success emit only the URL and nothing else — no issue key line, nothing about which field(s) changed or their new values, nothing about the browser being opened (opening it is an action, not report content, and adds nothing to the output). On failure emit the full root-cause report instead of a URL.
- This applies identically to an `edit`, a `transition`, and a `comment create`. For a bulk edit targeting multiple keys or JQL in the payload, do NOT open any browser tab at all. Emit one URL per affected key, one per line, and still nothing else.

## Example: Full Run (post-work description update)

```
> acli jira auth status
✓ Authenticated
  Site: your-org.atlassian.net
  Email: you@example.com

Ask: "Which ticket key?" -> User: "TEAM-482"
Ask: "What should change?" -> User: "The scope grew — update the description to
  mention we also added per-IP rate limiting, not just per-token."

> git log main..HEAD --pretty=format:"- %s"
- add token-bucket rate limiter middleware
- add per-IP rate limiting
- wire rate limiter into auth routes

Drafted update for TEAM-482:
  New Description:
    Overview
    Add rate limiting to the authentication endpoints so repeated
    requests from a single client or IP are throttled, protecting
    against brute-force and abuse.

    Changes
    - Add a token-bucket rate limiter middleware
    - Add per-IP rate limiting in addition to per-token limiting
    - Wire the rate limiter into the auth routes

  Do you approve this update? (yes/no/edit)

> User: yes

> acli jira workitem edit --generate-json
  # Use the returned schema to target TEAM-482 and embed the approved ADF
  # description. Include the Bug-only attribute only if the ticket is a Bug;
  # ask the user for its type if unknown. Omit unrelated field changes.
  # Ensure the parent directory exists. Write the complete payload with the file
  # tool or delegated agent to /tmp/agentic-coding-tool/jira-ticket-20260930T120002123456789Z.json.
  # This timestamp is illustrative; resolve a new unique timestamp for each invocation.
> acli jira workitem edit --from-json "/tmp/agentic-coding-tool/jira-ticket-20260930T120002123456789Z.json" --json
  { "key": "TEAM-482", ... }

  # Remove /tmp/agentic-coding-tool/jira-ticket-20260930T120002123456789Z.json with the file tool or delegated agent.

  # Success: open the ticket in the browser -- always, by default, no asking.
  # Opens a browser tab and prints no URL; its silence is not a failure.
> acli jira workitem view TEAM-482 --web

https://your-org.atlassian.net/browse/TEAM-482
```

## Constraints (flow-specific)

- NEVER edit a ticket without first getting its key from the user
- NEVER run a `transition` or `comment create` without the same approval gate as an `edit`
- Bulk edits targeting multiple keys or JQL in the payload require the same drafted-change-plus-approval flow as a single edit, and are only used when the user explicitly asks for a bulk update
