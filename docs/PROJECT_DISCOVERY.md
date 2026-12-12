# Project Discovery

This file explains how Markflow learns about a repo before it creates any docs. Read it before you build the init command.

## Goal

Markflow must understand a repo without changing it. Discovery is read only. It never installs a framework. It never edits source code. It never changes a build config.

## What discovery reads

Discovery looks for files that already exist in the repo. These files tell Markflow what stack the project uses.

- `package.json` points to a JavaScript or TypeScript project
- `composer.json` points to a PHP project
- `go.mod` points to a Go project
- `requirements.txt` or `pyproject.toml` points to a Python project
- `Cargo.toml` points to a Rust project
- `pom.xml` or `build.gradle` points to a Java project
- `pubspec.yaml` points to a framework project

It also reads configs that are already there. Examples are framework configs, test configs, and CI configs. It reads them to learn, not to change them.

Discovery scans nested members too. A manifest three levels deep inside apps or packages still counts. It also reads workspace evidence such as a workspaces field or a workspace file at the root. A repo counts as a monorepo when workspace evidence exists or when manifests live in more than one member area.

Discovery also reads MCP config files at the root. It collects the server names from .mcp.json, mcp.json, .cursor/mcp.json, and .vscode/mcp.json. Init writes the names into ARCHITECTURE.md and stores them in the version marker.

## What discovery does not do

Discovery does not guess architecture from folder names alone. A folder named `services` does not prove a service layer exists. A folder named `api` does not prove a REST API exists.

If Markflow cannot tell something from evidence, it marks it as TBD. It writes the question in the generated docs so a human can confirm it later.

Discovery does not invent decisions. It does not write an ADR for a choice no one made. It only records decisions that have evidence in the repo or in a human answer.

## Greenfield and brownfield

Greenfield means a new or empty repo. There is little to discover. Markflow creates a clean docs skeleton and leaves stack details as TBD until the project picks a stack.

Brownfield means a repo that already has code and configs. Discovery matters most here. Markflow scans the repo, lists what it found, and builds a first draft of the architecture notes from that evidence. A human then reviews the draft and fixes what is wrong.

Both modes use the same method. The only difference is how much context exists at the start.

## Doctor drift checks

Doctor runs discovery again and compares the result with the docs. It warns when the language line in ARCHITECTURE.md names a stack discovery did not find. Doctor also errors on a dead reference. A path named in AGENTS.md, the markflow README, or TASKS.md must exist on disk. It warns on legacy template files from older versions and never deletes them. Doctor only compares what discovery can see. It cannot check prose claims. A sentence that says the app uses one database while the code uses another stays unchecked. Doctor also checks that a test file names the code it tests. It reads the test file and looks for the code file name. It cannot check that the code is correct. A test that names the code but tests the wrong thing stays unchecked.

## Output of discovery

Discovery should produce a short summary. The summary lists the detected stack, the main folders, the test setup when it exists, and the open questions marked as TBD.

That summary goes into the generated docs. It does not go into source code. The user can edit it after init.
