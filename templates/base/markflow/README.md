# markflow

Purpose. This folder holds all project context for {{project_name}}. It is the single place for intent, decisions, specs, and tasks.
Read when. You start work on this project or you need to know why something was built this way.
Do not read when. You only need one specific spec. Open that spec directly instead.

## Map

- `docs/PRD.md`. Vision, users, and features. Read it when you start a new feature or check if a feature still fits the vision.
- `docs/ARCHITECTURE.md`. Stack, layout, and flow. Read it when you pick a stack or decide where code goes.
- `docs/DATA_MODEL.md`. Schema and relations. Read it when you change data.
- `docs/API.md`. Endpoints and payloads. Read it when you work on an API.
- `docs/TESTING.md`. Test strategy. Read it before you write tests.
- `docs/DEPLOY.md`. Release flow and env setup. Read it before you deploy.
- `docs/GLOSSARY.md`. Domain terms. Read it when a term is unclear.
- `docs/CODING_STANDARDS.md`. Code rules. Read it before you write or review code.
- `docs/STACK.md`. Libraries and their MCP servers. Read it when you add or replace a library.
- `docs/MCP.md`. MCP servers and setup. Read it when you set up an AI tool.
- `specs/index.md`. List of all specs plus status. Read it first before you open one spec.
- `specs/_template.md`. Template for a new spec. Use it when you create a spec.
- `.agents/MEMORY.md`. Dynamic context, lessons, and odd bugs.
- `.agents/PROMPTS.md`. Standard prompts.
- `.agents/RULES.md`. One line pointer to CODING_STANDARDS.md. It holds no duplicate rules.
- `.agents/mcp.json`. Master MCP config. Copy it to your AI tool location during sync. Do not put API keys here. Use env vars.
- `.agents/workflows`. Step by step SOPs, from review spec to pre deploy check.

## Levels

Work has three levels. Pick the level by scope and risk.

- Level 1 is for a small fix. It needs a short note, a code change, and a test run. It does not need a full spec. No workflow file covers it.
- Level 2 is for a normal feature. It needs a spec, a code change, and tests. It needs a short review. Use create-feature.md, implement-spec.md, review-spec.md, and sync-docs.md.
- Level 3 is for a large or risky feature. It needs a full spec, a review before coding, tests, and evidence. It may need an ADR. Use review-spec.md, implement-spec.md, and pre-deploy-check.md.

Onboarding and resume are not leveled. Onboarding starts a new project. Resume starts a new session.

## Tasks and changes

- `TASKS.md`. Active work and progress.
- `CHANGELOG.md`. Release history.
