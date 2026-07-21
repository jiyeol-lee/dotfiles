# Create a Ticket for Work Already Done (branch diff/commits)

## Workflow

1. **Preflight (flow-specific)**
   - Confirm inside a git repo: `git rev-parse --is-inside-work-tree`.
   - Determine current branch: `git rev-parse --abbrev-ref HEAD`. Abort if the current branch is `main` or `master` — there is nothing branch-specific to file.
   - Determine the base branch to diff against: default `main` if `git show-ref --verify --quiet refs/heads/main` succeeds, otherwise `master` if `git show-ref --verify --quiet refs/heads/master` succeeds; if the user explicitly specifies a different base branch, use that instead of the default.
   - Ensure there are commits to report: `git log <base>..HEAD --oneline` — if empty, report "no changes to file" and stop.

2. **Analyze changes**
   - Commit messages: `git log <base>..HEAD --pretty=format:"- %s"`.
   - File-level summary: `git diff <base>...HEAD --stat`.
   - Read the actual diff for key files when the stat alone doesn't explain intent: `git diff <base>...HEAD`.
   - Synthesize the **why** (the problem being solved or capability being added), not just a list of touched files.

3. **Draft the ticket**
   - **Summary** (title): one concise, imperative-mood line stating the work to be done, derived solely from the analyzed diff and commit content, **never from the branch name**. Put the approved wording in the JSON payload, not an inline shell argument.
   - **Description**: a short structured write-up covering an `Overview` (one or two sentences on what should be done and why) and a `Changes` bullet list (the work items to complete, summarized from the diff/commit analysis).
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

> git rev-parse --abbrev-ref HEAD
feature/rate-limit-middleware

> git show-ref --verify --quiet refs/heads/main
(exit 0 -- "main" exists locally, used as the base branch)

> git log main..HEAD --pretty=format:"- %s"
- add token-bucket rate limiter middleware
- wire rate limiter into auth routes
- add tests for rate limiter edge cases

> git diff main...HEAD --stat
 src/middleware/rateLimit.ts      | 64 ++++++++++++++++
 src/middleware/rateLimit.test.ts | 48 ++++++++++++
 src/routes/auth.ts               |  6 +-

Ask: "What's the Jira project key?" -> User: "TEAM"
Ask: "What work item type?" -> User: "Task"

Drafted ticket (task-to-be-done framing, derived from the diff/commits above,
NOT from the branch name "feature/rate-limit-middleware"):
  Summary: Add rate limiting to the authentication routes
  Description:
    Overview
    Add rate limiting to the authentication endpoints so repeated
    requests from a single client are throttled, protecting against
    brute-force and abuse.

    Changes
    - Add a token-bucket rate limiter middleware
    - Wire the rate limiter into the auth routes
    - Add tests covering rate limiter edge cases

  Do you approve creating this ticket? (yes/no/edit)

> User: yes

> acli jira workitem create --generate-json
  # Use the returned schema for project TEAM, type Task, the approved summary,
  # embedded ADF description, and assignment to you@example.com (the preflight
  # Email). Omit the Bug-only field.
  # Ensure the parent directory exists. Write the complete payload with the file
  # tool or delegated agent to /tmp/agentic-coding-tool/jira-ticket-20260930T120000123456789Z.json.
  # This timestamp is illustrative; resolve a new unique timestamp for each invocation.
> acli jira workitem create --from-json "/tmp/agentic-coding-tool/jira-ticket-20260930T120000123456789Z.json" --json
  { "key": "TEAM-482", ... }

  # Remove /tmp/agentic-coding-tool/jira-ticket-20260930T120000123456789Z.json with the file tool or delegated agent.

  # Success: open the ticket in the browser -- always, by default, no asking.
  # Opens a browser tab and prints no URL; its silence is not a failure.
> acli jira workitem view TEAM-482 --web

https://your-org.atlassian.net/browse/TEAM-482
```

## Constraints (flow-specific)

- NEVER run this workflow on the base branch (`main` or `master`)
- NEVER derive the ticket summary/title from the branch name — derive it only from the analyzed diff and commit content
