# Agent Testing

This file is a guide to test each workflow with a real AI agent. Read it when you change a workflow or add a new one. Do not read it when you only use the workflows. Just run them.

## Last tested

Tested on 2026-11-29 with Markflow 0.6.0, in a scratch project called task-list in /tmp. An AI agent ran the test by following the workflows, not a human with a specific agent tool.

- Init. Pass. The docs layer was created and doctor passed on the fresh project.
- Onboarding. Pass. The PRD and ARCHITECTURE were filled from the answers. One thing broke. Step 7 said to write the language in STACK.md, but the STACK.md template has no slot for it. The workflow step was fixed to write the language in ARCHITECTURE.md only.
- Review spec. Pass. The review found nothing missing. The spec moved from Draft to Approved.
- Implement spec. Pass. The feature was built. All 3 tests passed. The spec moved to Done. Doctor found no issues and counted 1 spec verified.
- Doctor. Pass. 0 errors, 0 warnings, 1 spec verified.

## How to test

Use a small test project. Run init in it first. Test one workflow at a time. Say the exact words. Check the result against the list. A workflow passes only when every check in its list passes. Write down what failed before you fix anything.

## Onboarding

Say. Start onboarding.

Check. The agent asks one question at a time. It asks the two language questions first. It fills PRD.md and ARCHITECTURE.md from your answers. It marks unknowns as TBD. It moves the Finish onboarding line to Done in TASKS.md.

Pass. PRD.md reads like your answers. No decision was invented. No code was written.

## Resume

Say. Resume.

Check. The agent reads TASKS.md. It runs doctor and reports the result in plain words. It reads specs/index.md and the active spec. It tells you where the project stopped and what the next task is. It waits for your answer before it starts.

Pass. The next task it names matches TASKS.md. It does not start work before you answer.

## Review spec

Say. Review spec 01.

Check. The agent reads the spec. It checks the goal, the requirements, out of scope, and the acceptance cases. It lists what is missing. It does not mark the spec Approved by itself.

Pass. The missing list is right. The spec stays Draft until you say yes. When you say yes, it changes Draft to Approved in the spec and in specs/index.md.

## Implement spec

Say. Implement spec 01.

Check. The agent reads the spec again. It writes code in small steps. It runs the app or the tests. It tells you the exact command or link to open. It checks the result against the spec in plain words. It lists the touched code files in Implementation and the tests in Tests. It marks the spec Done in the spec and in specs/index.md. It moves the Build line to Done in TASKS.md.

Pass. The app does what the spec says. The tests pass. Doctor finds no new errors.

## Sync docs

Say. Sync docs.

Check. The agent lists the docs that describe the changed code. It checks each doc still matches the code. It updates the doc when it is wrong. It updates STACK.md and MCP.md when a library changed. It runs doctor.

Pass. Every doc matches the code again. No code was changed to match a wrong doc.

## Pre-deploy check

Say. Pre-deploy check.

Check. The agent runs all tests. It checks the spec acceptance cases. It checks env vars are set without logging secrets. It checks CHANGELOG.md is updated. It deploys only when all checks pass.

Pass. A failing check blocks the deploy. A passing run deploys.

## Create feature

Say. Create the feature from spec 01.

Check. The agent reads the spec and checks its status is Approved. It reads ARCHITECTURE.md and CODING_STANDARDS.md. It writes code in the source folder. It writes tests in the test folder. It runs the tests. It updates TASKS.md when the feature is done.

Pass. The code follows CODING_STANDARDS.md. The tests pass. TASKS.md shows the feature done.
