# Sync Docs

Purpose. This file is the SOP to sync docs when code changes.
Read when. Code changed and docs may be out of date.
Do not read when. Only docs changed. That does not need a sync check.

Sync is part of done. Work is not done until the docs match the code.

## Steps

1. List the code that changed.
2. List the docs that describe the changed code.
3. Check each doc still matches the code.
4. Update the doc when it is wrong. Do not change code to match a wrong doc without a decision.
5. Update the Libraries and MCP servers sections in ARCHITECTURE.md when a library changed.
6. Run doctor and fix every error it reports.
7. Only then move the task to Done in TASKS.md. A Done line means the docs are in sync.
