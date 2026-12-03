---
name: principle-boundary-discipline
description: Puts validation, type narrowing, and error handling where data crosses a system boundary, and trusts typed data inside. Use when wiring validation, error handling, config parsing, or framework adapters.
---

# Boundary discipline

**Validate, narrow types, and handle errors where data crosses a system boundary (CLI args, config files, external APIs, network).** Inside, trust the types: no re-validation and no redundant nil checks. Parse raw data into domain types at the boundary, and keep transport and framework types out of the public surface. Business logic lives in pure functions with no framework dependencies. The shell that calls them is thin.

This justifies a translation layer only where data crosses a system boundary, not a forwarding layer inside the system.

Two tests. Is this data crossing a boundary right now? If not, the validation is redundant. Can this be a pure function the shell just calls? If yes, extract it.
