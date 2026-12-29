// Tests for markflow sync.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { runSync } from "../src/sync.js";

function git(dir, args) {
  spawnSync("git", args, { cwd: dir, encoding: "utf8" });
}

async function write(dir, rel, text) {
  await mkdir(join(dir, dirname(rel)), { recursive: true });
  await writeFile(join(dir, rel), text);
}

describe("sync", () => {
  it("creates a Done spec, index row, and TASKS line from the diff", async (t) => {
    const dir = await mkdtemp(join(tmpdir(), "markflow-sync-"));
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
    await write(dir, "markflow/TASKS.md", "# TASKS.md\n\n## Active\n\n## Done\n");
    await write(dir, "src/app.js", "export const a = 1;\n");
    git(dir, ["add", "-A"]);
    git(dir, ["commit", "-qm", "Add login page"]);
    await write(dir, "src/app.js", "export const a = 2;\n");

    const result = await runSync({ target: dir });
    assert.equal(result.ok, true);
    const spec = await readFile(join(dir, result.file), "utf8");
    assert.match(spec, /# Add login page/);
    assert.match(spec, /src\/app\.js/);
    assert.match(spec, /## Status\n\nDone/);
    const index = await readFile(join(dir, "markflow/specs/index.md"), "utf8");
    assert.match(index, /\| Done \|/);
    const tasks = await readFile(join(dir, "markflow/TASKS.md"), "utf8");
    assert.match(tasks, /- Add login page\. Spec 01 is Done/);
  });
});
