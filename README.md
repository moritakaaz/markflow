# Markflow

[![Test](https://github.com/moritakaaz/markflow/actions/workflows/test.yml/badge.svg)](https://github.com/moritakaaz/markflow/actions/workflows/test.yml)

A universal documentation-driven development system for humans and AI agents.

Markflow is built for solo builders first. It helps one person keep project intent in Markdown. Small teams can use it too. It gives humans and AI agents the same source to work from. It doesn't build your app. It builds the docs, specs, and workflows around your app so work stays consistent.

## What Markflow does

Markflow adds a docs layer to a repo that already exists. It doesn't init a framework. It doesn't install dependencies for your app. It doesn't change your build setup.

It reads what's already in the repo. Then it creates a clear place for intent, decisions, specs, and tasks. Humans and AI agents can then work from the same place.

## Own what you ship

Markflow doesn't make you a programmer. It won't save you if you don't understand what you're building.

If you can't explain what your code does, you can't own what it breaks. Vibe coding without fundamentals isn't building. It's gambling with other people's time, data, and money.

AI slop is still your slop. Learn the fundamentals, review the work, or don't ship the damn thing.

## How it works

```mermaid
flowchart TD
    A[Discover repo] --> B[Generate docs]
    B --> C[Write spec]
    C --> D[Implement code]
    D --> E[Run tests]
    E --> F{Check evidence}
    F -->|Pass| G[Done]
    F -->|Fail| C
```

First, Markflow looks at the repo. It checks manifest files and configs to learn what stack you use. It marks what it can't tell as TBD. It doesn't guess your architecture.

Next, it creates a `markflow` folder and an `AGENTS.md` file in your repo. The `markflow` folder holds your PRD, architecture notes, specs, and tasks. The `AGENTS.md` file tells an AI agent where to start and what to read.

Then you write specs in Markdown. An AI agent reads the spec and the rules in AGENTS.md, and writes code and tests. A human can do the same work without AI. The spec stays readable for both.

If a check fails, you go back to the Markdown first. You fix the spec or the code, then you test again. That loop is the core of Markflow.

## Install

Node is only for the CLI. Markflow itself is plain Markdown. If Node isn't your stack, don't install it for this. Copy the templates by hand instead. See docs/MANUAL_SETUP.md. You lose stack detection and doctor. You keep the docs, the workflows, and the rules.

With Node 18 or newer, run this in your repo. It doesn't install app dependencies.

```sh
npx @moritakaaz/markflow init
```

## Usage

Run these in your repo after install. See packages/cli/README.md for the full list.

```sh
npx @moritakaaz/markflow init
npx @moritakaaz/markflow doctor
npx @moritakaaz/markflow spec new "Login page" --from-diff
npx @moritakaaz/markflow check-changes --staged
npx @moritakaaz/markflow sync
npx @moritakaaz/markflow hook install
npx @moritakaaz/markflow --help
```

Use `init --minimal` for a small starter set. Use `init --agent claude` to also create CLAUDE.md. The agent flag takes generic, claude, codex, cursor, or copilot. The default is generic.

Run plain `init` again to add files that are missing. It never overwrites a file you filled.

Run `--help` to see all commands and flags. Run `--version` to see the CLI version.

## Small projects

Use `init --minimal` for a small project. It creates 7 files instead of 11. You still get onboarding, specs, and doctor.

Run plain `init` later to upgrade to the full set. Files you already filled stay as they are.

Skip Markflow for a one off script you'll never open again.

## Quick start

1. Run init in your repo.
2. Open your AI tool and say: start onboarding.
3. Write your first spec in `markflow/specs` and list it in `markflow/specs/index.md`.
4. Run doctor to check the docs, then start coding from the approved spec.

## Say this to your agent

You don't need to explain the project. Hand the agent your project repo link and one of these lines. AGENTS.md routes the agent to the PRD, the architecture, the tasks, and the active spec.

A repo with no Markflow yet. The agent sets it up and interviews you once.

```text
Clone <your project repo link>, run npx @moritakaaz/markflow init --minimal, read AGENTS.md, then start onboarding. Ask me one question at a time.
```

The same setup with no Node. The agent copies the templates by hand and installs nothing.

```text
Clone <your project repo link>. Then clone https://github.com/moritakaaz/markflow into a temp folder and follow its docs/MANUAL_SETUP.md for the minimal set. Replace the placeholders, remove the variant markers, read AGENTS.md, then start onboarding. Ask me one question at a time. Do not install Node.
```

A repo that already uses Markflow, in a new session. The agent reports where work stopped and waits.

```text
Clone <your project repo link>, read AGENTS.md, then resume. Tell me where the project stopped and what the next task is.
```

The same repo, when you want the agent to start work right away.

```text
Clone <your project repo link>, read AGENTS.md, resume, then do the next task in TASKS.md.
```

One specific task. Sync and doctor are part of done, so you don't need to ask for them. Naming them once helps with an agent that skips the rules.

```text
Read AGENTS.md, then <your task>. Follow the work levels, sync the docs, and run doctor before you call it done.
```

## Doctor and verified specs

Doctor checks the docs layer. It errors on missing files, leftover placeholders, broken links, and dead references. A dead reference is a path named in AGENTS.md, the markflow README, or TASKS.md that doesn't exist. Doctor warns on legacy files from older versions. It never deletes them.

A spec is verified when it's Done and it names implementation files that exist and test files that exist. Doctor counts verified specs in its Info line. Doctor can't check that the code does what the spec says. A human or a review still has to read the code and the test.

Sync is part of done. When code changes, update the docs that describe it and run doctor before you move a task to Done.

You can run doctor in CI. This example uses GitHub Actions.

```yaml
- uses: actions/checkout@v4
  with:
    fetch-depth: 0
- uses: actions/setup-node@v4
  with:
    node-version: 22
- run: npx @moritakaaz/markflow doctor
- run: npx @moritakaaz/markflow check-changes --base origin/master
```

Check-changes fails when code changed and no spec changed. It catches the case doctor can't see. The docs look fine, but nobody wrote the spec. A change that needs no spec can say so with [skip-spec] in the commit message.

On your own machine, run hook install once. The pre-commit hook runs doctor and the staged check before a commit lands. It never overwrites a hook you already have.

Spec new starts the next numbered spec and adds its index row. With --from-diff it fills Implementation and Tests from the files you changed. You still write the goal and the reasons. The machine only lists files.

## Without Node

Markflow works without Node. The docs are plain Markdown. Copy the templates by hand, or hand the no Node prompt above to your agent. See docs/MANUAL_SETUP.md for the steps and the hand checklist that replaces doctor.

## Core ideas

- Markflow adapts to your project. Your project doesn't adapt to Markflow.
- Markdown holds intent, requirements, and decisions. Code and tests show what the system actually does.
- One method works across languages and frameworks. Adapters handle the differences per agent and per stack.
- Work matches its size. A small bug fix doesn't need the same process as a large feature.
- No file is overwritten without approval. Adoption can be step by step.
- Every file must earn its place. No doc may point at a file that doesn't exist.
- Sync is part of done. A Done line means the docs match the code.

Read `docs/PRINCIPLES.md` for the full list.

## Repo layout

- `docs` holds the methodology. Start with `PRINCIPLES.md`, then `PROJECT_DISCOVERY.md` and `ADAPTATION.md`. Read `docs/EXAMPLE.md` for a bad doc next to a good doc.
- `packages/cli` holds the command line tool. It has the init and doctor commands.
- `templates/base` holds the files init copies into a repo. That includes AGENTS.md and the markflow folder.
- `.github/workflows` holds the CI workflow. It runs the CLI tests on Node 18 and 22.
- `README.md` is this file. It stays short.
- `CONTRIBUTING.md` explains how to help.
- `CHANGELOG.md` tracks notable changes.

## Contributing

Read `CONTRIBUTING.md` first. You can help with or without AI. Keep changes small. Use English in docs and code. Keep commit messages short and clear.

## License

Markflow uses the MIT License. See `LICENSE` for the full text.
