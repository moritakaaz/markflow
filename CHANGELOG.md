# Changelog

All notable changes to Markflow will be noted here. The format is simple. Newest version goes on top.

## 0.10.0 - 2026-12-29

- Add sync. It creates the next spec from the current diff, titles it from the last commit, marks it Done, and adds the TASKS Done line. You still write Goal and Acceptance, because the reason for a change can't be read from a diff.
- Init now installs the pre-commit hook by itself when the project is a git repo. Projects without CI still get the guard.

## 0.9.1 - 2026-12-28

- Fix npm package metadata. The package page now shows the README, keywords, repository, and homepage.

## 0.9.0 - 2026-12-28

- Add check-changes. Code that changed with no spec change now fails in CI and before a commit. Use [skip-spec] for a change that needs no spec.
- Add spec new with --from-diff. It numbers the spec, fills Implementation and Tests from changed files, and adds the index row.
- Add hook install. The pre-commit hook runs doctor and the staged spec check. It never overwrites an existing hook without --force.
- Grow the CLI test suite to 139 tests

## 0.8.0 - 2026-12-12

Breaking changes. Read this before you upgrade.

- Remove the update command. Run init again to add missing files. Init never overwrites a file you filled.
- Remove the file hash system. Old markers with hashes still read fine. The hashes are ignored.
- Use one version number. The marker holds version, project, agent, minimal, and discovery.
- Slim the full template set from 33 files to 11 files. Minimal stays 7 files.
- Merge stack, libraries, MCP servers, testing, and deploy notes into ARCHITECTURE.md.
- Merge code rules into AGENTS.md.
- Keep three workflows. Onboarding, resume, and sync docs.
- Remove per app docs for monorepos. Discovery still lists members in ARCHITECTURE.md.
- Give AGENTS.md, the markflow README, and TASKS.md minimal and full variants. A minimal project names no file that init did not create.
- Doctor errors on a dead reference. A path named in a router file must exist.
- Doctor warns on legacy template files. It never deletes them. Delete them yourself when you're sure.
- Sync is part of done. A Done line in TASKS.md means the docs match the code.
- Add copy and paste prompts for handing a repo to an agent. They live in the README and in the template markflow README. One prompt sets Markflow up with no Node, for stacks that don't use Node.
- Make the docs follow the style rules they teach. Contractions where they sound natural. A test fails on banned cliche words in the repo docs.
- Grow the CLI test suite to 133 tests

## 0.7.0 - 2026-11-29

- Add migration notes for 0.6.0
- Check whole stack in drift detection
- Add strict mode to doctor
- Generate per app docs for monorepos
- Check test references implementation
- Mark verified specs in doctor
- Fix onboarding language step
- Record live agent workflow test
- Grow the CLI test suite to 143 tests

## 0.6.0 - 2026-11-29

- Fix doctor passing a corrupt marker
- Fix init crashing on an incomplete marker
- Add drift detection to doctor
- Add traceability sections to specs
- Strengthen spec status checks
- Add real agent testing guide
- Add per app docs for monorepos
- Document version migration
- Grow the CLI test suite to 126 tests

## 0.5.0 - 2026-11-29

- Add resume workflow for returning sessions
- Add Done status for finished specs
- Detect MCP servers during discovery
- Make STACK.md table fit any project
- Warn when index status differs from spec status
- Add workflow trigger phrases to template AGENTS.md
- Grow the CLI test suite to 103 tests

## 0.4.5 - 2026-11-28

- Warn on deleted language lines
- Grow the CLI test suite to 75 tests

## 0.4.4 - 2026-11-28

- Fix conflicting file name rules in template AGENTS.md
- Move English-only rules into their own section
- Warn on empty language value
- Grow the CLI test suite to 73 tests

## 0.4.3 - 2026-11-28

- Warn on unknown status value
- Match spec index by path and markdown link
- Check language answers in PRD
- Add house rules to template AGENTS.md
- Grow the CLI test suite to 72 tests

## 0.4.2 - 2026-11-28

- Read Draft from the Status line only
- Match spec index by exact file name
- Ignore TBD in hidden comments
- Keep untouched user owned files on update
- Keep machine keywords in English in every doc
- Add CI badge to README
- Grow the CLI test suite to 67 tests

## 0.4.1 - 2026-11-28

- Ask language first in onboarding, before the problem

## 0.4.0 - 2026-11-28

- Add usage section, quick start, and repo layout to README
- Ask language in onboarding and record it in PRD
- Fill TASKS with five steps and name the user as approver
- Split TBD count into now and later in doctor
- Grow the CLI test suite to 62 tests

## 0.3.0 - 2026-11-27

- Add CI workflow running CLI tests on Node 18 and 22
- Link onboarding workflow in template AGENTS.md
- Warn when PRD, ARCHITECTURE, and TASKS are still templates, with a Next line
- Detect dependencies without framework names and list them in STACK.md
- Add File column to specs/index.md so doctor can find specs by file name
- Grow the CLI test suite to 58 tests

## 0.2.0 - 2026-11-27

- Fix update overwriting files the user wrote before init
- Fix update reverting filled ARCHITECTURE.md and STACK.md to the blank template
- Fix doctor and doc drift, including the cursor file check
- Skip build and venv dirs in discovery
- Fail loudly when the ARCHITECTURE.md template fill cannot run
- Fill glossary definitions
- Require sources for doc claims
- Add doctor quality checks for empty acceptance, Approved specs with TBD, and a PRD still the template
- Add onboarding workflow and prompt
- Print the next step after init
- Hide template instructions in HTML comments and warn when they are left visible
- Add minimal init mode
- Add a bad and good doc example
- Grow the CLI test suite to 48 tests

## 0.1.0 - 2026-11-27

- Add README, LICENSE, and CONTRIBUTING docs
- Add Code of Conduct and Security Policy
- Add core principles, project discovery, and adaptation docs
- Add base templates for the markflow folder and AGENTS.md
- Add CLI with init, doctor, and update commands
- Add project discovery for many manifests, multi-stack, and monorepo
- Write discovery results into ARCHITECTURE.md, STACK.md, and the version marker
- Make init non-destructive and safe to run again
- Add agent flag with generic, claude, codex, cursor, and copilot
- Add version marker with file hashes for safe updates
- Fix command parser with help and version
- Add CLI test suite with 27 tests
- Publish the CLI as @moritakaaz/markflow on npm
- Bundle templates in the published package
