# Manual setup

This guide shows how to use Markflow without Node. Read it when you want the docs layer but you do not want to install Node or run the CLI. Node is not your stack. That is fine. The CLI is a helper, not the method.

## Say this to your agent

An agent can do this setup for you. Paste this line with your project repo link.

```text
Clone <your project repo link>. Then clone https://github.com/moritakaaz/markflow into a temp folder and follow its docs/MANUAL_SETUP.md for the minimal set. Replace the placeholders, remove the variant markers, read AGENTS.md, then start onboarding. Ask me one question at a time. Do not install Node.
```

## Copy the templates

1. Get the templates. Clone the repo or download the latest release zip from GitHub.
2. Copy AGENTS.md from templates/base to your project root. If your project already has AGENTS.md, merge the two files by hand.
3. Copy the markflow folder from templates/base to your project root. That is the full set of 11 files. For the minimal set of 7 files, copy only the markflow README, TASKS.md, docs/PRD.md, docs/ARCHITECTURE.md, and the specs folder.
4. Replace every {{project_name}} in AGENTS.md and in the markflow folder with your project name. Use find and replace in your editor.
5. Remove the variant markers by hand. Delete each block between the minimal markers. Then delete the full marker lines and keep the text between them. For the minimal set, do the reverse.
6. Fill in the docs. Start with PRD.md, then ARCHITECTURE.md. Pick your first tasks in TASKS.md.

## Agent files

AGENTS.md is the only file most agents need. For other agents, copy AGENTS.md to the file that agent reads.

- Claude reads CLAUDE.md.
- Copilot reads .github/copilot-instructions.md.
- Cursor reads .cursor/rules/markflow.mdc. Put this frontmatter on top of the copied text.

```text
---
description: Markflow project instructions
globs:
alwaysApply: true
---
```

## What you miss without the CLI

Init does not detect your stack, so fill ARCHITECTURE.md by hand. Doctor needs Node, so run this checklist by hand instead. It covers the checks that matter most.

- These files exist. AGENTS.md, markflow/README.md, markflow/TASKS.md, markflow/docs/PRD.md, markflow/docs/ARCHITECTURE.md, and markflow/specs/index.md.
- No {{project_name}} is left in any file.
- No variant marker line is left in any file.
- Every path named in AGENTS.md, the markflow README, and TASKS.md exists on disk.
- Every spec file is listed in markflow/specs/index.md with the same status as the spec.
- A Done spec names implementation files and test files that exist.

Nothing restores a missing file for you, so copy it from the templates by hand. The version marker markflow/.markflow.json is made by the CLI, so you can skip it. Nothing needs it.

## Later

If you install Node later, run npx @moritakaaz/markflow init in the same project. Init never overwrites your files. It only adds what is missing.
