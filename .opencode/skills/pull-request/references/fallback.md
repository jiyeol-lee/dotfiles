## Why

Explain the problem and why it warrants a change. Back it up with a concrete example, measurement or cited requirement.

## What changed

Pick a concrete case. Describe what happened before, what happens now and which change accounts for the difference. For example: "The importer used to save each row as it read it. It now validates the whole CSV before saving anything, so an invalid row leaves the address book untouched."

Show only the lines from the actual diff that explain the key changes. Put each excerpt in a fenced block starting with ```` ```diff ````.

## Verification

Connect each claim to a check you actually performed. Give the starting conditions, the action a reviewer can repeat and the result you observed. Explain how the result demonstrates the goal. Include before and after results when you measured both. Call out failures and material gaps.

Instead of "tests passed," show what the check established. For example: "Starting with an empty address book, I imported a two-row CSV with a missing email in row 2. The importer flagged row 2 and the address book stayed empty. I filled in the email and retried. Both contacts appeared exactly once."
