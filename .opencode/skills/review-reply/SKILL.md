---
name: review-reply
description: Drafts replies to review findings on a pull request, as one comment quoting each finding from a review summary or pull request comment, and as a reply in each inline thread, shows the drafts, and posts them once the user approves. Not for deciding whether a finding is valid. Use when the user wants to answer review findings on a pull request, from a person or a bot, such as "reply to the review", "answer the AI review", "reply to the inline comments", "tell them this one is not valid", or "say it's already addressed".
---

# Review reply

The replies let the reviewer close each finding without asking a follow-up question. Draft them, show them, and post only after the user approves.

## Steps

1. **Collect the findings and their verdicts.** Take each finding as the review wrote it, and the verdict the user or the conversation settled on: valid, already addressed, or not valid. If a finding has no settled verdict, stop and ask for one. This skill does not judge findings.
2. **Sort each finding by where it lives.**
   - Summary finding: listed in a review's summary body or in a pull request comment, such as an AI review's findings list.
   - Inline finding: a review comment on a line of code, in its own thread. Note the ID of the thread's first comment.
3. **Gather the evidence for each reason** from the conversation and the code. A reason names the file, function, or commit it relies on, so the reviewer can check it without asking.
4. **Draft the replies.**
   - Summary findings: one comment for all of them, in the review's order, using the template below.
   - Inline findings: one reply per thread, holding only the reason. Do not quote the finding, since the thread already shows it.
5. **Show every draft** in fenced blocks, each inline reply labeled with its file and line, and ask whether to post them. Revise until the user approves. Never post a draft the user has not seen.
6. **Post them,** writing each body to a temporary file first.
   - Summary comment: `gh pr comment <number> --body-file <file>`.
   - Inline reply: `gh api repos/<owner>/<repo>/pulls/<number>/comments/<comment-id>/replies -F body=@<file>`.
7. **Return each posted link.**

## Template

For summary findings:

```
> <finding title 1>

<reason>

> <finding title 2>

<reason>
```

Open each reason, in the summary comment and in each inline reply, with its verdict:

- Not valid: `Not an issue: <why the finding does not hold>.`
- Already addressed: `Already addressed: <where it is handled, with the file, function, or commit>.`
- Valid: `Fixed in <commit>: <what changed>.` If the user chose not to fix it here: `Valid, deferred to <ticket>: <why it is out of scope>.`

## Rules

- Quote a summary finding's title exactly. Do not reword it.
- Keep each reason to a few sentences, in plain words. Do not restate the finding.
- Cite code by path and function name. Paste code only when one line shows the point, as inline code.
- Write `@name` only for a real login the user wants notified.
- Put every summary finding in the one comment, and answer each inline finding in its own thread, never in the summary comment.
- Do not resolve threads. The user asks for that separately.

## Reply

Every reply includes these sections:

- **Draft**: every draft in fenced blocks, before posting.
- **Posted**: each posted link, after posting.
