# acli Mechanics

This file holds the authoritative `acli` flag table, the `/tmp/agentic-coding-tool` temporary-file workflow, the ADF description format, and the reporting contract.

## Verified `acli` Flags

The table below is the authoritative flag reference for this skill. Never run a discovery or introspection command to look a flag up, except the prescribed `acli jira workitem create --generate-json` and `acli jira workitem edit --generate-json` calls to obtain operation-specific payload templates.

```
project list     --limit  --recent
create           --generate-json  --from-json  --json
edit             --generate-json  --from-json  --json  --yes
view             <KEY> (positional -- NOT --key)  --web
transition       --key  --status  --jql  --yes  --json
```

## Tool-compatible temporary files

After approval, obtain the template for the operation with `acli jira workitem create --generate-json` or `acli jira workitem edit --generate-json`. Follow that template's field names, nesting, and value types; do not guess a schema or reuse a create payload for an edit. Put all field values in the JSON, including the approved summary, project and type for creation, and creation assignment to the `Email:` value from `acli jira auth status` in the template's supported representation. For edits, include the target selector using the generated schema and only the approved changes; omit unrelated template defaults so they do not overwrite existing values. If the schema does not establish how to express a required value or selector, stop and ask rather than inventing fields or falling back to inline flags.

Preserve approved wording with JSON string escaping, not shell escaping. Embed a changed description as an ADF object in the payload's description field; the whole payload is not an ADF document.

Use `/tmp/agentic-coding-tool/jira-ticket-<timestamp>.json` for each create/edit invocation, including edits without a description. Resolve `<timestamp>` once to a unique concrete timestamp with enough precision to avoid collisions. Use that same absolute path for writing, the command, and cleanup. Never pass the literal placeholder or reuse the example timestamps below. A retry gets a new timestamp and path.

1. Use a dedicated file/directory-capable tool to ensure `/tmp/agentic-coding-tool` exists and write the complete approved operation-specific JSON payload to the resolved path.
2. If the active agent lacks the required tool, delegate directory creation, file creation, and cleanup to a writer-enabled generator agent. Subagents start without context, so pass the exact absolute path, the approved content for creation, and the requested file operation. Do not ask the delegated agent to infer the path or content.
3. The executing agent runs one single-line `acli` command with `--from-json "/tmp/agentic-coding-tool/jira-ticket-<timestamp>.json"`.
4. Remove the temporary file with the file tool, directly or through the same delegation pattern, before reporting.

`--from-json` reads the file content. It does not attach the local file to the Jira ticket or add a link to it.

In this constrained execution context, do not use shell redirection (`>` or `>>`), heredoc operators (`<<`), command substitution (`$()`), variable assignments for payloads, pipes, semicolons, line continuations, multiline Bash payloads, or clever shell escaping. Use the dedicated writer and remover instead.

If a `create` or `edit` command fails after the payload file exists, retain the raw command output in context as reporting evidence, remove the file with the file tool or delegated generator agent, and only then report the terminal failure. Cleanup is also required before reporting an unknown-flag or usage error. Do not run another `acli` command to clean up or investigate.

## Description format

Follow the templates below depending on whether the ticket is a bug or a feature/task. The templates are written in Markdown for readability, but the actual description must be converted to Atlassian Document Format (ADF) JSON before writing to Jira.

NEVER write "how" or implementation details in the description — the description is a forward-looking specification of what should be done, not a changelog of what was done or how it should be done. The description is for the benefit of the ticket's assignee and reviewers, not for the author.

### If it is a bug ticket

```markdown
<Description paragraph - what should be done>

### Root cause

<Root cause paragraph — one or two sentences on what caused the bug.>

### Symptoms

<Symptoms paragraph — bulleted list, each item a single sentence.>

### Steps to reproduce

<Step-by-step reproduction instructions — numbered list, each step a single sentence.>

### Expected behavior

<What the correct behavior should be - bulleted list, each item a single sentence.>

### Out of scope

<Out-of-scope paragraph — what is explicitly not part of this ticket. If there is no out-of-scope content, display "N/A".>
```

### If it is a feature or task ticket

```markdown
<Description paragraph - what should be done>

### Acceptance criteria

<Acceptance criteria paragraph - bulleted list, each item a single sentence.>

### Out of scope

<Out-of-scope paragraph — what is explicitly not part of this ticket. If there is no out-of-scope content, display "N/A".>
```

## Description Format: Atlassian Document Format (ADF) JSON

Use the operation-specific generated template for the enclosing payload, as described above.

> [!IMPORTANT]
> On Bug creation, include the following in the payload. On edits, include it only when explicitly approved or required by an approved type change. Omit `customfield_10036` for non-Bugs and otherwise leave existing values unchanged. If an edit needs this attribute, confirm the resulting ticket type with the user when unknown rather than making an extra pre-write `view` call.
> `"additionalAttributes": { "customfield_10036": { "value": "Internal User(s) - Non-PD" } }`

ALWAYS write ticket descriptions as valid Atlassian Document Format (ADF) JSON, NEVER as plain Jira wiki markup such as `h2.`, `*bold*`, or `{{code}}`. `--from-json` reads the operation payload, not a bare ADF document. Embed the ADF object as its description value. Jira-Server-style wiki markup is not parsed by Jira Cloud's ADF-based REST API and has been observed to make the description come back **silently `null`** with no error from `acli`.

Draft the description in plain readable form for the user first, get approval, then convert it to an ADF `doc` before writing. This valid JSON fragment illustrates an embedded description only, not a complete create/edit payload. Use the template's enclosing schema and the appropriate description structure above:

```json
{
  "description": {
    "type": "doc",
    "version": 1,
    "content": [
      {
        "type": "heading",
        "attrs": { "level": 2 },
        "content": [{ "type": "text", "text": "Overview" }]
      },
      {
        "type": "paragraph",
        "content": [
          { "type": "text", "text": "Add rate limiting to the " },
          {
            "type": "text",
            "text": "auth endpoints",
            "marks": [{ "type": "strong" }]
          },
          { "type": "text", "text": " using a " },
          {
            "type": "text",
            "text": "token-bucket",
            "marks": [{ "type": "code" }]
          },
          { "type": "text", "text": " algorithm." }
        ]
      },
      {
        "type": "heading",
        "attrs": { "level": 2 },
        "content": [{ "type": "text", "text": "Changes" }]
      },
      {
        "type": "bulletList",
        "content": [
          {
            "type": "listItem",
            "content": [
              {
                "type": "paragraph",
                "content": [
                  {
                    "type": "text",
                    "text": "Add a token-bucket rate limiter middleware"
                  }
                ]
              }
            ]
          },
          {
            "type": "listItem",
            "content": [
              {
                "type": "paragraph",
                "content": [
                  {
                    "type": "text",
                    "text": "Wire the rate limiter into the auth routes"
                  }
                ]
              }
            ]
          }
        ]
      }
    ]
  }
}
```

Write the complete operation-specific payload to the resolved `/tmp/agentic-coding-tool/jira-ticket-<timestamp>.json` path with the dedicated file-writing tool or delegated writer workflow above, then pass it via `--from-json`. The JSON must be syntactically valid, with double-quoted strings and no trailing commas. Author it correctly in a single pass; do NOT run a separate command to validate, lint, or re-read the temporary file.

## Reporting

This section defines, for every flow, exactly what you output once the work is done. The flow files defer to it — they do not restate it.

### On success: open the browser, then the URL and nothing else

"Success" means the write completed. On success, do exactly these two things, in this order:

1. Open the ticket in the browser — always, by default, without asking: `acli jira workitem view <ISSUE_KEY> --web`. This call takes `--web` only — never combine it with `--fields` or `--json`. It opens a browser tab and **prints no URL**: do NOT try to parse a URL out of its output, and do NOT treat its lack of output as a failure.
2. Emit the ticket URL as your final output** — **exactly the ticket URL on its own line and nothing else:

```
https://<site-domain-from-acli-jira-auth-status>/browse/<ISSUE_KEY>
```

### On failure: what failed, and why

"Failure" means anything that prevents success: the auth preflight failing, or a `create`/`edit`/`transition`/`comment create` call erroring.

On failure, do NOT print a URL as if it succeeded, and do NOT open the browser. If a payload file exists, preserve the raw `acli` evidence in context and complete the tool-based or delegated cleanup before reporting. Then emit a full root-cause report in this exact format:

1. What failed — which step: auth preflight, `create`, `edit`, `transition`, or `comment create`.
2. Root cause — the specific underlying reason, stated plainly (e.g. "not authenticated", "the payload JSON was rejected", "`acli` returned an unknown-flag/usage error"). If the root cause cannot be determined from the evidence available, say so explicitly rather than guessing; an inferred cause must be labelled as an inference, not stated as fact.
3. Evidence — the exact `acli` command that was run and its raw, verbatim, unedited output/error. Do not paraphrase, truncate, or clean up `acli` output.
