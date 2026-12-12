# AGENTS.md

This file is the router for AI agents in this project. Read it first.

## Start here

All project context lives in the `markflow` folder. Do not create new Markdown files in the root.

<!-- markflow:full -->
If the PRD is still the template, start with the onboarding workflow in `markflow/.agents/workflows/onboarding.md`. It interviews the user one question at a time and fills the first docs.

If the PRD is already filled and this is a new session, start with the resume workflow in `markflow/.agents/workflows/resume.md`. The user says resume.

What the user says.

- Start onboarding. It runs `markflow/.agents/workflows/onboarding.md`.
- Resume. It runs `markflow/.agents/workflows/resume.md`.
- Sync docs. It runs `markflow/.agents/workflows/sync-docs.md`.
<!-- /markflow:full -->
<!-- markflow:minimal -->
If the PRD is still the template, start onboarding. Ask one question at a time. Ask the two language questions first. Then ask about the problem, the users, and what the product must not do. Write the answers in `markflow/docs/PRD.md`. Write the stack and layout in `markflow/docs/ARCHITECTURE.md`. Mark what you do not know as TBD. Do not write code before the first spec is approved.

If the PRD is already filled and this is a new session, resume. Read `markflow/TASKS.md`. Run doctor and report errors and warnings in plain words. Read `markflow/specs/index.md` and the active spec. Tell the user where the project stopped. Ask what to do next and wait for the answer.

When code changes, sync the docs before you call the work done. List the docs that describe the changed code. Update each doc that is wrong. Run doctor. A Done line in `markflow/TASKS.md` means the docs are in sync.
<!-- /markflow:minimal -->

Start with these files in order.

1. Read `markflow/docs/PRD.md` to learn what this project is.
2. Read `markflow/docs/ARCHITECTURE.md` to learn the stack and the layout of source code.
3. Read `markflow/specs/index.md` to learn which spec is active.
4. Read `markflow/TASKS.md` to learn what is done and what is left.

## Rules you must not break

- Code is in English. Docs are in English for this template. Change the doc language in `markflow/docs/PRD.md` when the project needs another language. The Markflow repo itself is English only. Your project is not.
- Use English in file and folder names too.
- Keep these words in English in every doc. Status, Acceptance, Approved, Draft, Done, and TBD. Doctor reads them. Write the rest in any language.
- Write short sentences. Write like you talk to a teammate. Avoid em dashes. Avoid colons in prose.
- Keep commits small. One logical change per commit. Use the imperative mood. Keep the subject short and clear. Good examples are Add README and Fix typo in PRINCIPLES.
- Do not invent architecture or decisions. If you do not know something, say so and ask. Do not overwrite user files without approval. Do not change code outside the scope of your task.
- Every doc file starts with a short note on what it is for and when to read it. Keep the README short. Put details in docs.
- Follow the file naming style of the language. Use English words, and kebab-case when the language has no rule.
- One function should do one task. Keep a function short enough to read at a glance. Pass data in through params. Return one result. If a function needs a comment to explain what it does, split it.
- Keep one topic per file. Put imports first, then constants, then the main function, then helpers. If a file grows past a few hundred lines, split it.
- Rules that a machine can check belong in lint and format config, not in docs. Keep the config and these rules in sync.
- Write a comment only when logic is hard to follow without it. Use simple comments. For one line use //. For many lines use /* */. Do not use decorative comment lines.
- All code lives in the source folder found during discovery. Tests live in the test folder found during discovery. Do not create new top level folders for code.
- Specs in `markflow/specs` are the source for intent and requirements. If code differs from a spec, stop and check both. Do not assume the spec is always right.
- Every claim in a doc comes from one of three places. What the user said. What the code shows. Or TBD. Never invent a decision or an architecture detail.
- All links inside `markflow` must be relative to that folder. Do not use absolute paths from the root.
- Sync is part of done. When code changes, update the docs that describe it and run doctor before you move a task to Done.

### When the docs are in English

- Avoid formal and cliché words. Avoid words like delve, leverage, seamless, robust, and cutting edge.
- Use contractions. Write don't instead of do not when it sounds natural.

## If you are human and you do not use AI

<!-- markflow:full -->
Ignore the `markflow/.agents` folder. Read the project README instead.
<!-- /markflow:full -->
<!-- markflow:minimal -->
Read the project README instead.
<!-- /markflow:minimal -->
