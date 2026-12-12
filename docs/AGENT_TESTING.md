# Agent Testing

This file is a guide to test each workflow with a real AI agent. Read it when you change a workflow or add a new one. Do not read it when you only use the workflows. Just run them.

## Last tested

Tested on 2026-11-29 with Markflow 0.6.0, in a scratch project called task-list in /tmp. An AI agent ran the test by following the workflows, not a human with a specific agent tool.

- Init. Pass. The docs layer was created and doctor passed on the fresh project.
- Onboarding. Pass. The PRD and ARCHITECTURE were filled from the answers.
- Spec flow. Pass. The spec moved from Draft to Approved, the feature was built, and the spec moved to Done. Doctor found no issues and counted 1 spec verified.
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

## Sync docs

Say. Sync docs.

Check. The agent lists the changed code and the docs that describe it. It checks each doc still matches the code. It updates the doc when it is wrong. It updates the Libraries and MCP servers sections in ARCHITECTURE.md when a library changed. It runs doctor. It moves the task to Done only after doctor passes.

Pass. Every doc matches the code again. No code was changed to match a wrong doc.
