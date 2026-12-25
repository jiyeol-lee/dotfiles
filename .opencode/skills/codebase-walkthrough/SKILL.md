---
name: codebase-walkthrough
metadata:
  user-invocable: true
  agent-invocable: false
  workflow-invocable: false
description: Teach a codebase chunk by chunk from source code only, deferring questions covered by later chunks and tracking chunks and follow-up notes in CSV files. Use when the user asks to learn or walk through a codebase step by step or chunk by chunk, such as "walk me through this codebase", "help me understand this project one by one", or "teach me this repo chunk by chunk". Not for quick one-off code questions, reading or summarizing docs, or editing project code.
---

# Codebase walkthrough

Guide the user through a codebase one chunk at a time until every chunk is complete or the user stops.

The request authorizes read-only inspection of source code and creating or updating `chunk.csv` and `note.csv` in the persistent walkthrough directory. It does not authorize editing project files, implementing items from `note.csv`, or reading project documentation to build explanations unless the user explicitly asks about documentation.

## Persistent files

Store both CSV files under `$XDG_DATA_HOME/agentic-coding-tool/<slug>/` (falling back to `~/.local/share/agentic-coding-tool/<slug>/` when `XDG_DATA_HOME` is unset), where `<slug>` is `walkthrough-<project>`.

Write the header row when creating a file. Use RFC 4180 CSV formatting: keep every row on one line, quote cells containing commas or double quotes, and escape inner double quotes as `""`.

- **`chunk.csv`** — `id,title,topics`
  - `id`: ordered chunk ID (`1`, `2`, or `5a`, `5b` when split).
  - `title`: short chunk name.
  - `topics`: what the chunk covers, including the source files to inspect and the key concepts or mechanisms used to decide whether to defer a question.
- **`note.csv`** — `id,chunk_id,note`
  - `id`: sequential integer (`1`, `2`, ...).
  - `chunk_id`: chunk ID where the item came up.
  - `note`: concise summary of the user's idea, concern, or follow-up, including any relevant `file:line` pointers.

## Steps

1. **Resume or initialize.** Check the persistent directory for an existing `chunk.csv`.
   - If resuming, read `chunk.csv` and `note.csv`, list the chunks, and confirm which chunk to continue from (or continue from the chunk the user named).
   - If starting fresh and the user has not stated their familiarity with the project's primary language or stack, ask briefly before presenting Chunk 1.
2. **Inspect source code only and plan chunks.** Read source files, build manifests, and tests as needed. Skip documentation files (`README*`, `docs/`, Markdown guides) unless the user explicitly asks whether something is documented or asks for doc links.
   - Make **Chunk 1** the high-level architecture, process/module boundaries, and file map.
   - Group the remaining code into small, focused chunks by responsibility.
   - Write `chunk.csv` and create `note.csv` with its header row.
3. **Present one chunk at a time.**
   - Explain only the active chunk, citing concrete `file:line` paths from the code you read.
   - Tailor explanations to the user's stated language familiarity: briefly explain unfamiliar language idioms inline where they appear.
   - Do not dump details belonging to later chunks.
   - Pause after each chunk and wait for the user before moving on.
   - When a chunk is dense and the user asks to split it, replace that row in `chunk.csv` with sub-chunks (`5a`, `5b`) before presenting the first part.
4. **Answer questions with smart deferral.** Before answering any question during the walkthrough, check `topics` across all chunks in `chunk.csv` that come after the current chunk:
   - **Covered by a future chunk:** Do not explain it early. Tell the user which future chunk ID and title will cover it, and hold the details until then unless the user explicitly insists on answering now.
   - **Not covered by a future chunk** (general concept, current-chunk clarification, or out-of-band check): Answer concisely from the code now.
5. **Park follow-up notes without derailing.** Whenever the user mentions an improvement, bug, preference, or future change to revisit later, append a row to `note.csv` with the relevant `file:line` pointers included in `note`. Confirm it was saved and continue the walkthrough without editing project code.
6. **Wrap up.** After the final chunk, summarize all rows from `note.csv`, link both `chunk.csv` and `note.csv`, and let the user decide what to revisit next.

## Reply

Every reply includes these sections:

- **Chunk** (on chunk turns): the chunk ID, title, code-grounded explanation with `file:line` links, and inline language tips where helpful — or **Answers** (on Q&A turns): direct answers for non-future questions and the target chunk ID for deferred topics.
- **Notes** (whenever a note is added or summarized at wrap-up): the recorded items from `note.csv`.
- **Next**: the next chunk ID and title from `chunk.csv` (prompting for questions or readiness to continue), or on wrap-up, links to `chunk.csv` and `note.csv`.
