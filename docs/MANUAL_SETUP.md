# Manual setup

This guide shows how to use Markflow without Node. Read it when you want the docs layer but you do not want to install Node or run the CLI.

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

Init does not detect your stack, so fill ARCHITECTURE.md by hand. Doctor does not check your files, so check by hand that the required files exist and no {{project_name}} is left.

- AGENTS.md
- markflow/README.md
- markflow/TASKS.md
- markflow/docs/PRD.md
- markflow/docs/ARCHITECTURE.md
- markflow/specs/index.md
- markflow/.markflow.json

Nothing restores a missing file for you, so copy it from the templates by hand. The version marker markflow/.markflow.json is made by the CLI, so you can skip it.

## Later

If you install Node later, run npx @moritakaaz/markflow init in the same project. Init never overwrites your files. It only adds what is missing.
