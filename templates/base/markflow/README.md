# markflow

Purpose. This folder holds all project context for {{project_name}}. It is the single place for intent, decisions, specs, and tasks.
Read when. You start work on this project or you need to know why something was built this way.
Do not read when. You only need one specific spec. Open that spec directly instead.

## Map

- `docs/PRD.md`. Vision, users, and features. Read it when you start a new feature or check if a feature still fits the vision.
- `docs/ARCHITECTURE.md`. Stack, libraries, layout, flow, testing, and deploy notes. Read it when you pick a stack or decide where code goes.
- `specs/index.md`. List of all specs plus status. Read it first before you open one spec.
- `specs/_template.md`. Template for a new spec. Use it when you create a spec.
- `TASKS.md`. Active work and progress. A Done line means the docs are in sync with the code.
<!-- markflow:full -->
- `docs/adr/_template.md`. Template for an architecture decision record. Use it when a choice affects architecture.
- `.agents/workflows/onboarding.md`. Interview steps for a new project.
- `.agents/workflows/resume.md`. Steps to start a new session.
- `.agents/workflows/sync-docs.md`. Steps to sync docs after code changes.
<!-- /markflow:full -->

## Levels

Work has three levels. Pick the level by scope and risk.

- Level 1 is for a small fix. It needs a code change, a test run, and a Done line in `TASKS.md`. It does not need a full spec.
- Level 2 is for a normal feature. It needs a spec, a code change, tests, and a doc sync. It needs a short review.
- Level 3 is for a large or risky feature. It needs a full spec, a review before coding, tests, and evidence. It may need an ADR when it changes architecture.

Onboarding and resume are not leveled. Onboarding starts a new project. Resume starts a new session.

## Say this to your agent

Hand a new agent your project repo link and one of these lines. It reads AGENTS.md first and finds the rest itself.

```text
Clone <your project repo link>, read AGENTS.md, then resume. Tell me where the project stopped and what the next task is.
```

```text
Clone <your project repo link>, read AGENTS.md, resume, then do the next task in TASKS.md.
```

```text
Read AGENTS.md, then <your task>. Follow the work levels, sync the docs, and run doctor before you call it done.
```

## Sync is part of done

When code changes, update the docs that describe it. Run doctor. Only then move the task to Done in `TASKS.md`. Doctor needs Node. With no Node, check by hand that every path named in AGENTS.md, this README, and `TASKS.md` exists, and that no placeholder is left.
