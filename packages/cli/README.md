# Markflow

A living documentation layer for AI coding agents. Markflow creates specs, tasks, and architecture docs in your repo, and its doctor checks that the docs stay in sync with the code.

## Tests

Run tests with npm test from this folder. Tests use temp dirs only. They never touch a real repo. They cover discovery, init, doctor, the command parser, and agent adapters.

## Usage

Install it with npx @moritakaaz/markflow init. Then run one of these commands. A command you don't know is rejected and creates no files.

- `markflow init` creates the docs layer in the current repo. It creates 11 files. Run it again to add files that are missing. It never overwrites a file you filled.
- `markflow init --minimal` creates only PRD, ARCHITECTURE, one spec, and TASKS, plus AGENTS.md and the markflow README. Doctor checks only those files in a minimal project. Run plain `markflow init` later to add the rest.
- `markflow init --agent claude` also creates CLAUDE.md. Use `--agent codex` for Codex, which reads AGENTS.md. Use `--agent cursor` for .cursor/rules/markflow.mdc. Use `--agent copilot` for .github/copilot-instructions.md.
- `markflow doctor` checks the docs layer for missing files, leftover placeholders, broken internal links, dead references, and specs missing from the index. It warns on legacy template files from older versions and never deletes them. It reports errors, warnings, and info. Only errors make it exit with 1. It also checks inline and reference style links. A spec status can be Draft, Approved, or Done. Done isn't a draft and gets no warning. Use `markflow doctor --strict` to fail the check on warnings too.
- `markflow check-changes --base origin/master` fails when code changed and no spec in markflow/specs changed. Use --staged before a commit. Add [skip-spec] to the commit message for a change that needs no spec.
- `markflow spec new "Login page" --from-diff` creates the next numbered spec, fills Implementation and Tests from changed files, and adds the index row.
- `markflow sync` creates the next spec from the current diff, titles it from the last commit, marks it Done, and adds the TASKS Done line. You still write Goal and Acceptance.
- `markflow hook install` writes a pre-commit hook that runs doctor and check-changes --staged. It refuses to overwrite an existing hook. Use --force only when you mean it.
- `markflow --help` shows the commands.
- `markflow --version` shows the CLI version.

Init reads a repo, then copies the base templates into it. It's non-interactive by default. It doesn't init a framework. It doesn't install app dependencies.

If AGENTS.md already exists, init leaves it alone and prints a warning. Add the router lines from the template yourself.

Init detects MCP servers from .mcp.json, mcp.json, .cursor/mcp.json, and .vscode/mcp.json at the root. It writes the server names into markflow/docs/ARCHITECTURE.md and stores them in markflow/.markflow.json.

If markflow/.markflow.json isn't valid JSON, init prints a clear error and exits with 1. An old marker with file hashes still reads fine. The hashes are ignored. Fix the file or delete it, then run init again.

In a new session in an old project, say resume. The resume workflow reads TASKS.md, runs doctor, and tells you where the project stopped.

Use --agent to pick the agent file. The default is generic and creates AGENTS.md only. Use --agent claude to also create CLAUDE.md. Use --agent cursor to also create .cursor/rules/markflow.mdc.

Init also writes markflow/.markflow.json. That file holds the Markflow version, the project name, the agent, the minimal flag, and the discovery result.

Doctor checks a repo for missing Markflow files. Run it with doctor. It reports missing files, placeholders that were not replaced, and dead references. It exits with 1 when it finds issues.

Init detects stacks from manifest files at the root and in packages and apps members. It scans nested members up to three levels deep. It reports each stack with its evidence file and confidence, and it marks a repo as a monorepo when workspace evidence exists or when it finds manifests in more than one member. It also records test and CI configs it finds at the root. Init writes what it found into markflow/docs/ARCHITECTURE.md, and it stores the full discovery result in markflow/.markflow.json. It only fills docs that it just created. It never changes docs the user already edited.

See docs/PROJECT_DISCOVERY.md for how discovery works.
