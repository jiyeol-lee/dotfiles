---
name: principle-unit-and-integration-tests
metadata:
  user-invocable: true
  agent-invocable: true
  workflow-invocable: false
description: Design and maintain automated unit and integration tests. Use before planning concrete cases or assertions for those tests, writing or changing them, or deciding which to keep or remove. Not for manual checks, visual testing, linting, type checking, benchmarking or running existing tests alone.
---

# Unit and integration tests

- Cover new and changed behavior. Use a unit test for a rule in isolation and an integration test for behavior that depends on components working together.
- Before refactoring, pin the behavior with a test that passes before and after. For a bug fix, show the regression test fails on the original behavior and passes on the fix.
- Do not write tests solely to confirm that an old implementation or feature was removed.
- When removing a feature, test any resulting behavior that remains in the requirements.

## Test behavior, not implementation

A test is a claim about what users of the code can observe through its interface: return values, errors, state they can read back, and effects on outside systems. Private helpers, internal call order, and intermediate data are implementation.

Judge each test against two imagined edits:

- **Break the behavior**, such as a wrong value or a skipped or doubled effect. If the test still passes, it proves nothing. The usual causes are a loose assertion, an expected value computed by the code under test, and an assertion on data the test built itself.
- **Change the internals** and keep every observable result. If the test fails, it is pinned to the implementation.

Keep a test that catches the first edit and survives the second. Rewrite or delete the rest. Drive the code through its public interface with a concrete input, and derive the expected value from the requirement. Assert the error type callers branch on, not the message.
