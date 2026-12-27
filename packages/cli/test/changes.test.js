// Tests for check-changes, spec new, and hook install.
// Each test builds its own temp git repo.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { isCodeFile, isSpecFile } from "../src/changes.js";
import { runHookInstall } from "../src/hook.js";
import { runSpecNew, slugify } from "../src/spec.js";

async function tempRepo(t) {
  const dir = await mkdtemp(join(tmpdir(), "markflow-changes-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  git(dir, ["init", "-q"]);
  git(dir, ["config", "user.email", "test@example.com"]);
  git(dir, ["config", "user.name", "Test"]);
  await write(dir, "markflow/specs/index.md", [
    "# Specs Index", "", "| ID | File | Title | Status |", "|---|---|---|---|",
    "| 01 | TBD | TBD | Draft |", "",
  ].join("\n"));
  await write(dir, "markflow/specs/_template.md", [
    "# Spec Template", "", "## Goal", "", "## Implementation", "",
    "## Tests", "", "## Status", "", "Draft", "",
  ].join("\n"));
  await write(dir, "src/app.js", "export const a = 1;\n");
  git(dir, ["add", "-A"]);
  git(dir, ["commit", "-qm", "Start"]);
  return dir;
}

function git(dir, args) {
  const result = spawnSync("git", args, { cwd: dir, encoding: "utf8" });
  assert.equal(result.status, 0, result.stderr);
  return result.stdout.trim();
}

async function write(dir, rel, text) {
  const full = join(dir, rel);
  await mkdir(dirname(full), { recursive: true });
  await writeFile(full, text);
}

describe("classify", () => {
  it("code and spec files are told apart", () => {
    assert.equal(isCodeFile("src/app.js"), true);
    assert.equal(isCodeFile("README.md"), false);
    assert.equal(isCodeFile("markflow/specs/01-login.md"), false);
    assert.equal(isSpecFile("markflow/specs/01-login.md"), true);
    assert.equal(isSpecFile("markflow/specs/index.md"), false);
    assert.equal(slugify("Login Page!"), "login-page");
  });
});

describe("check-changes", () => {
  it("staged code with no spec fails", async (t) => {
    const dir = await tempRepo(t);
    await write(dir, "src/app.js", "export const a = 2;\n");
    git(dir, ["add", "-A"]);
    const { runCheckChanges } = await import("../src/changes.js");
    const result = await runCheckChanges({ target: dir, staged: true });
    assert.equal(result.ok, false);
    assert.deepEqual(result.code, ["src/app.js"]);
  });

  it("staged code with a spec passes", async (t) => {
    const dir = await tempRepo(t);
    await write(dir, "src/app.js", "export const a = 2;\n");
    await write(dir, "markflow/specs/01-login.md", "# Login\n");
    git(dir, ["add", "-A"]);
    const { runCheckChanges } = await import("../src/changes.js");
    const result = await runCheckChanges({ target: dir, staged: true });
    assert.equal(result.ok, true);
  });

  it("docs only change passes and skip-spec commit passes", async (t) => {
    const dir = await tempRepo(t);
    const base = git(dir, ["rev-parse", "HEAD"]);
    await write(dir, "README.md", "Hello\n");
    git(dir, ["add", "-A"]);
    git(dir, ["commit", "-qm", "Docs"]);
    const { runCheckChanges } = await import("../src/changes.js");
    assert.equal((await runCheckChanges({ target: dir, base })).ok, true);
    const base2 = git(dir, ["rev-parse", "HEAD"]);
    await write(dir, "src/app.js", "export const a = 3;\n");
    git(dir, ["add", "-A"]);
    git(dir, ["commit", "-qm", "Tiny fix [skip-spec]"]);
    assert.equal((await runCheckChanges({ target: dir, base: base2 })).ok, true);
  });
});

describe("spec new", () => {
  it("creates a numbered spec and index row from the diff", async (t) => {
    const dir = await tempRepo(t);
    await write(dir, "src/app.js", "export const a = 2;\n");
    await write(dir, "test/app.test.js", "// app test\n");
    const result = await runSpecNew({ target: dir, title: "Login page", fromDiff: true });
    assert.equal(result.ok, true);
    assert.equal(result.file, "markflow/specs/01-login-page.md");
    const text = await readFile(join(dir, result.file), "utf8");
    assert.match(text, /# Login page/);
    assert.match(text, /## Implementation\n\nsrc\/app\.js/);
    assert.match(text, /## Tests\n\ntest\/app\.test\.js/);
    const index = await readFile(join(dir, "markflow/specs/index.md"), "utf8");
    assert.match(index, /\| 01 \| 01-login-page\.md \| Login page \| Draft \|/);
    const again = await runSpecNew({ target: dir, title: "Next thing" });
    assert.equal(again.file, "markflow/specs/02-next-thing.md");
  });
});

describe("hook install", () => {
  it("installs an executable hook and refuses to overwrite others", async (t) => {
    const dir = await tempRepo(t);
    const result = await runHookInstall({ target: dir });
    assert.equal(result.ok, true);
    const mode = (await stat(result.path)).mode;
    assert.equal(mode & 0o100, 0o100);
    assert.match(await readFile(result.path, "utf8"), /check-changes --staged/);
    assert.equal((await runHookInstall({ target: dir })).ok, true);
    await writeFile(result.path, "#!/bin/sh\necho mine\n");
    assert.equal((await runHookInstall({ target: dir })).ok, false);
    assert.equal((await runHookInstall({ target: dir, force: true })).ok, true);
  });
});
