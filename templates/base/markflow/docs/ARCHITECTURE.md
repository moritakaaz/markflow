# ARCHITECTURE.md

Purpose. This file explains the stack, the layout, and the flow of {{project_name}}.
Read when. You pick a stack or decide where code goes.
Do not read when. You need one feature detail. Open its spec instead.

## Detected stack

<!-- markflow:instruction: Write what discovery found. If discovery found nothing yet, write TBD. -->

- Language. TBD
- Framework. TBD
- Database. TBD

## Layout

<!-- markflow:instruction: Write where code lives. Write where tests live. Do not invent folders that do not exist yet. Mark planned folders as planned. -->

## Flow

<!-- markflow:instruction: Write how a request or a job moves through the system. Use short steps. Keep it to five steps or less when you can. -->

1. TBD
2. TBD
3. TBD

## Libraries

<!-- markflow:instruction: Add one row per need. The need comes from the project, not from this table. Keep the reason short. Do not add a library without a need and a reason. -->

| Need | Library | Reason |
|---|---|---|

## MCP servers

<!-- markflow:instruction: List the MCP servers this project uses. Write the name and what it is for. Do not write API keys here. Use env vars. -->

- TBD

## Testing

<!-- markflow:instruction: Write the exact command to run tests. Write what a pass looks like. Write what you test at each level. -->

- Command. TBD

## Deploy

<!-- markflow:instruction: Write the steps from main branch to production. List the env vars that are required, with example values only. Write how to roll back a bad release. -->

1. TBD

## Data and API

This project does not need a separate data or API doc yet. When the schema or the endpoints grow past a short section here, write that doc and link it from this section.

## Decisions

<!-- markflow:full -->
Use `adr/_template.md` when a choice affects architecture. Link to the ADR here. Do not repeat the full reason here.
<!-- /markflow:full -->
<!-- markflow:minimal -->
Record a choice that affects architecture here in one or two lines. Say what you picked and give the reason.
<!-- /markflow:minimal -->
