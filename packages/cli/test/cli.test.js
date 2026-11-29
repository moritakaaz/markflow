// Tests for the Markflow CLI.
// Run them with npm test from packages/cli.
// Each test uses its own temp dir, so tests never touch real repos.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { discover } from "../src/discover.js";
import { runDoctor } from "../src/doctor.js";
import { fillArchitecture, runInit } from "../src/init.js";
import { runUpdate } from "../src/update.js";

const CLI = join(dirname(fileURLToPath(import.meta.url)), "../src/index.js");

async function tempDir(t) {
  const dir = await mkdtemp(join(tmpdir(), "markflow-test-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  return dir;
}

async function write(dir, rel, text) {
  const full = join(dir, rel);
  await mkdir(dirname(full), { recursive: true });
  await writeFile(full, text);
}

function runCli(args, cwd) {
  return spawnSync("node", [CLI, ...args], { cwd, encoding: "utf8" });
}

describe("discover", () => {
  it("empty dir is greenfield with TBD stack", async (t) => {
    const dir = await tempDir(t);
    const result = await discover(dir);
    assert.equal(result.mode, "greenfield");
    assert.equal(result.stack, "TBD");
    assert.deepEqual(result.stacks, []);
    assert.equal(result.monorepo, false);
  });

  it("go.mod means Go with high confidence", async (t) => {
    const dir = await tempDir(t);
    await write(dir, "go.mod", "module demo");
    const result = await discover(dir);
    assert.equal(result.mode, "brownfield");
    assert.equal(result.stack, "Go");
    assert.equal(result.stacks[0].evidence, "go.mod");
    assert.equal(result.stacks[0].confidence, "high");
  });

  it("two manifests at root means two stacks, not a monorepo", async (t) => {
    const dir = await tempDir(t);
    await write(dir, "package.json", "{}");
    await write(dir, "composer.json", "{}");
    const result = await discover(dir);
    assert.equal(result.stacks.length, 2);
    assert.equal(result.monorepo, false);
  });

  it("nested monorepo finds all four manifests", async (t) => {
    const dir = await tempDir(t);
    await write(dir, "package.json", "{}");
    await write(dir, "apps/web/frontend/package.json", "{}");
    await write(dir, "apps/api/package.json", "{}");
    await write(dir, "packages/shared/package.json", "{}");
    const result = await discover(dir);
    assert.equal(result.manifests.length, 4);
    assert.equal(result.monorepo, true);
  });

  it("workspace evidence marks a monorepo with one member", async (t) => {
    const dir = await tempDir(t);
    await write(dir, "package.json", '{"workspaces":["packages/*"]}');
    await write(dir, "pnpm-workspace.yaml", "");
    await write(dir, "packages/one/package.json", "{}");
    const result = await discover(dir);
    assert.equal(result.monorepo, true);
    assert.equal(result.workspace.detected, true);
  });

  it("detects dependencies from package.json", async (t) => {
    const dir = await tempDir(t);
    await write(
      dir,
      "package.json",
      JSON.stringify({
        dependencies: { alpha: "^1.0.0", beta: "^2.0.0" },
        devDependencies: { gamma: "^3.0.0" },
      })
    );
    const result = await discover(dir);
    assert.deepEqual(
      result.dependencies.map((d) => d.name),
      ["alpha", "beta", "gamma"]
    );
    assert.equal(result.dependencies[0].confidence, "detected");
    assert.equal(result.dependencies[0].evidence, "package.json");
  });

  it("detects dependencies from requirements.txt", async (t) => {
    const dir = await tempDir(t);
    await write(dir, "requirements.txt", "alpha==1.0\nbeta>=2.0\n");
    const result = await discover(dir);
    assert.deepEqual(
      result.dependencies.map((d) => d.name),
      ["alpha", "beta"]
    );
  });

  it("detects dependencies from go.mod", async (t) => {
    const dir = await tempDir(t);
    await write(
      dir,
      "go.mod",
      "module example.com/demo\n\ngo 1.21\n\nrequire (\n\tgithub.com/example/alpha v1.0.0\n\tgithub.com/example/beta/v4 v4.0.0\n)\n"
    );
    const result = await discover(dir);
    assert.deepEqual(
      result.dependencies.map((d) => d.name),
      ["alpha", "beta"]
    );
  });

  it("skips venv, target, and .next dirs", async (t) => {
    const dir = await tempDir(t);
    await write(dir, "package.json", "{}");
    await write(dir, "venv/requirements.txt", "");
    await write(dir, "target/Cargo.toml", "");
    await write(dir, ".next/package.json", "{}");
    const result = await discover(dir);
    assert.deepEqual(
      result.stacks.map((s) => s.name),
      ["JavaScript"]
    );
    assert.deepEqual(result.manifests, ["package.json"]);
  });

  it("records test and CI configs", async (t) => {
    const dir = await tempDir(t);
    await write(dir, "vitest.config.ts", "");
    await write(dir, ".github/workflows/ci.yml", "");
    const result = await discover(dir);
    assert.ok(result.configs.includes("vitest.config.ts"));
    assert.ok(result.configs.includes(".github/workflows"));
  });

  it("discovers MCP servers from config files", async (t) => {
    const dir = await tempDir(t);
    await write(
      dir,
      ".mcp.json",
      JSON.stringify({ mcpServers: { alpha: {}, beta: {} } })
    );
    await write(
      dir,
      ".vscode/mcp.json",
      JSON.stringify({ mcpServers: { beta: {}, gamma: {} } })
    );
    const result = await discover(dir);
    assert.deepEqual(result.mcpServers, ["alpha", "beta", "gamma"]);
  });

  it("empty dir has no MCP servers", async (t) => {
    const dir = await tempDir(t);
    const result = await discover(dir);
    assert.deepEqual(result.mcpServers, []);
  });

  it("returns members with their stacks", async (t) => {
    const dir = await tempDir(t);
    await write(dir, "apps/web/package.json", "{}");
    await write(dir, "apps/api/go.mod", "module demo");
    const result = await discover(dir);
    assert.equal(result.monorepo, true);
    const byDir = new Map(
      result.members.map((m) => [m.dir, m.stacks])
    );
    assert.deepEqual(byDir.get("apps/web"), ["JavaScript"]);
    assert.deepEqual(byDir.get("apps/api"), ["Go"]);
  });
});

describe("init", () => {
  it("creates AGENTS.md and the markflow folder", async (t) => {
    const dir = await tempDir(t);
    const result = await runInit({ target: dir });
    assert.equal(result.ok !== false, true);
    const agents = await readFile(join(dir, "AGENTS.md"), "utf8");
    assert.ok(agents.length > 0);
    const marker = JSON.parse(
      await readFile(join(dir, "markflow/.markflow.json"), "utf8")
    );
    assert.equal(marker.project, dir.split("/").pop());
  });

  it("writes discovery into docs on a multi-stack repo", async (t) => {
    const dir = await tempDir(t);
    await write(dir, "package.json", "{}");
    await write(dir, "composer.json", "{}");
    await runInit({ target: dir });
    const arch = await readFile(
      join(dir, "markflow/docs/ARCHITECTURE.md"),
      "utf8"
    );
    assert.ok(arch.includes("Language. PHP, JavaScript") || arch.includes("Language. JavaScript, PHP"));
    const stack = await readFile(join(dir, "markflow/docs/STACK.md"), "utf8");
    assert.ok(stack.includes("Detected stacks"));
    const marker = JSON.parse(
      await readFile(join(dir, "markflow/.markflow.json"), "utf8")
    );
    assert.equal(marker.discovery.stacks.length, 2);
  });

  it("never overwrites an existing agent file", async (t) => {
    const dir = await tempDir(t);
    await write(dir, "CLAUDE.md", "MY OWN RULES");
    await runInit({ target: dir, agent: "claude" });
    const text = await readFile(join(dir, "CLAUDE.md"), "utf8");
    assert.equal(text, "MY OWN RULES");
  });

  it("rerun restores a deleted file", async (t) => {
    const dir = await tempDir(t);
    await runInit({ target: dir });
    await rm(join(dir, "markflow/docs/STACK.md"));
    await runInit({ target: dir });
    const text = await readFile(join(dir, "markflow/docs/STACK.md"), "utf8");
    assert.ok(text.includes("STACK.md"));
  });

  it("empty marker restores a deleted file", async (t) => {
    const dir = await tempDir(t);
    await runInit({ target: dir });
    await write(dir, "markflow/.markflow.json", "{}");
    await rm(join(dir, "markflow/docs/API.md"));
    const result = await runInit({ target: dir });
    assert.equal(result.ok !== false, true);
    const text = await readFile(join(dir, "markflow/docs/API.md"), "utf8");
    assert.ok(text.includes("API.md"));
  });

  it("marker with rootFiles but no files restores a deleted file", async (t) => {
    const dir = await tempDir(t);
    await runInit({ target: dir });
    const marker = JSON.parse(
      await readFile(join(dir, "markflow/.markflow.json"), "utf8")
    );
    delete marker.files;
    await writeFile(
      join(dir, "markflow/.markflow.json"),
      JSON.stringify(marker, null, 2)
    );
    await rm(join(dir, "markflow/docs/API.md"));
    const result = await runInit({ target: dir });
    assert.equal(result.ok !== false, true);
    const text = await readFile(join(dir, "markflow/docs/API.md"), "utf8");
    assert.ok(text.includes("API.md"));
  });

  it("marker that parses to a string fails init with a clear error", async (t) => {
    const dir = await tempDir(t);
    await runInit({ target: dir });
    await write(dir, "markflow/.markflow.json", '"hello"');
    const result = runCli(["init"], dir);
    assert.equal(result.status, 1);
    assert.match(result.stdout, /not valid JSON/);
    assert.ok(!result.stdout.includes("SyntaxError"));
    assert.ok(!result.stdout.includes("TypeError"));
  });

  it("fillArchitecture fills language and evidence", () => {
    const filled = fillArchitecture("- Language. TBD\n- Framework. TBD\n", {
      stacks: [{ name: "Go", evidence: "go.mod", confidence: "high" }],
      monorepo: false,
    });
    assert.ok(filled.includes("- Language. Go"));
    assert.ok(filled.includes("- Evidence. go.mod (high)"));
    assert.ok(filled.includes("- Monorepo. No"));
  });

  it("fillArchitecture leaves framework as TBD", () => {
    const filled = fillArchitecture("- Language. TBD\n- Framework. TBD\n", {
      stacks: [{ name: "JavaScript", evidence: "package.json", confidence: "high" }],
      monorepo: false,
    });
    assert.ok(filled.includes("- Framework. TBD"));
  });

  it("writes detected dependencies into docs", async (t) => {
    const dir = await tempDir(t);
    await write(
      dir,
      "package.json",
      JSON.stringify({ dependencies: { alpha: "^1.0.0" } })
    );
    await runInit({ target: dir });
    const arch = await readFile(
      join(dir, "markflow/docs/ARCHITECTURE.md"),
      "utf8"
    );
    assert.ok(arch.includes("- Framework. TBD"));
    const stack = await readFile(
      join(dir, "markflow/docs/STACK.md"),
      "utf8"
    );
    assert.ok(stack.includes("## Detected dependencies"));
    assert.ok(stack.includes("- alpha from package.json, detected"));
  });

  it("fillArchitecture throws when template lines are missing", () => {
    assert.throws(
      () =>
        fillArchitecture("# ARCHITECTURE\n\nNo lines here.\n", {
          stacks: [{ name: "Go", evidence: "go.mod", confidence: "high" }],
          monorepo: false,
        }),
      /template changed/
    );
  });

  it("minimal init creates only the minimal files", async (t) => {
    const dir = await tempDir(t);
    const result = await runInit({ target: dir, minimal: true });
    assert.equal(result.minimal, true);
    for (const file of [
      "AGENTS.md",
      "markflow/README.md",
      "markflow/TASKS.md",
      "markflow/docs/PRD.md",
      "markflow/docs/ARCHITECTURE.md",
      "markflow/specs/index.md",
      "markflow/specs/_template.md",
    ]) {
      await readFile(join(dir, file), "utf8");
    }
    for (const file of [
      "markflow/docs/STACK.md",
      "markflow/docs/CODING_STANDARDS.md",
      "markflow/CHANGELOG.md",
    ]) {
      await assert.rejects(readFile(join(dir, file), "utf8"));
    }
    const marker = JSON.parse(
      await readFile(join(dir, "markflow/.markflow.json"), "utf8")
    );
    assert.equal(marker.minimal, true);
  });

  it("full init upgrades a minimal project", async (t) => {
    const dir = await tempDir(t);
    await runInit({ target: dir, minimal: true });
    const result = await runInit({ target: dir });
    assert.equal(result.minimal, false);
    await readFile(join(dir, "markflow/docs/STACK.md"), "utf8");
    const marker = JSON.parse(
      await readFile(join(dir, "markflow/.markflow.json"), "utf8")
    );
    assert.equal(marker.minimal, false);
  });

  it("created AGENTS.md points to onboarding", async (t) => {
    const dir = await tempDir(t);
    await runInit({ target: dir });
    const text = await readFile(join(dir, "AGENTS.md"), "utf8");
    assert.ok(text.includes("markflow/.agents/workflows/onboarding.md"));
  });

  it("onboarding asks the two language questions", async (t) => {
    const dir = await tempDir(t);
    await runInit({ target: dir });
    const workflow = await readFile(
      join(dir, "markflow/.agents/workflows/onboarding.md"),
      "utf8"
    );
    assert.ok(workflow.includes("which language to use in this conversation"));
    assert.ok(workflow.includes("which language to use for docs and code comments"));
    assert.ok(workflow.includes("Code names stay in English"));
    assert.ok(
      workflow.indexOf("which language to use in this conversation") <
        workflow.indexOf("Start with the problem")
    );
    const prd = await readFile(join(dir, "markflow/docs/PRD.md"), "utf8");
    assert.ok(prd.includes("## Language"));
    assert.ok(prd.includes("- Conversation language. TBD"));
    assert.ok(prd.includes("- Docs language. TBD"));
  });

  it("tasks list the first five steps and review names the user as approver", async (t) => {
    const dir = await tempDir(t);
    await runInit({ target: dir });
    const tasks = await readFile(join(dir, "markflow/TASKS.md"), "utf8");
    assert.ok(tasks.includes("Finish onboarding in markflow/.agents/workflows/onboarding.md"));
    assert.ok(tasks.includes("Write spec 01 from markflow/specs/_template.md"));
    assert.ok(tasks.includes("Review spec 01 with review-spec.md"));
    assert.ok(tasks.includes("Build spec 01 with implement-spec.md"));
    assert.ok(tasks.includes("Update TASKS.md when spec 01 is done"));
    const review = await readFile(
      join(dir, "markflow/.agents/workflows/review-spec.md"),
      "utf8"
    );
    assert.ok(review.includes("Only the user marks a spec Approved"));
    assert.ok(review.includes("change Draft to Approved in the spec and in specs/index.md"));
    assert.ok(review.includes("Then coding starts with implement-spec"));
  });

  it("init suggests onboarding on first run only", async (t) => {
    const dir = await tempDir(t);
    const first = await runInit({ target: dir });
    assert.equal(
      first.nextStep,
      "Open your AI tool and say: start onboarding."
    );
    const second = await runInit({ target: dir });
    assert.equal(second.nextStep, undefined);
  });

  it("unknown agent fails and creates no files", async (t) => {
    const dir = await tempDir(t);
    const result = await runInit({ target: dir, agent: "bogus" });
    assert.equal(result.ok, false);
    await assert.rejects(readFile(join(dir, "AGENTS.md"), "utf8"));
  });

  it("init creates resume.md and AGENTS.md mentions it", async (t) => {
    const dir = await tempDir(t);
    await runInit({ target: dir });
    const resume = await readFile(
      join(dir, "markflow/.agents/workflows/resume.md"),
      "utf8"
    );
    assert.ok(resume.includes("Read markflow/TASKS.md"));
    assert.ok(resume.includes("Run doctor"));
    assert.ok(resume.includes("where the project stopped"));
    const agents = await readFile(join(dir, "AGENTS.md"), "utf8");
    assert.ok(agents.includes("markflow/.agents/workflows/resume.md"));
    assert.ok(agents.includes("The user says resume"));
  });

  it("onboarding asks which language the user knows when there is no code", async (t) => {
    const dir = await tempDir(t);
    await runInit({ target: dir });
    const workflow = await readFile(
      join(dir, "markflow/.agents/workflows/onboarding.md"),
      "utf8"
    );
    assert.ok(workflow.includes("ask which language the user knows best"));
    assert.ok(
      workflow.indexOf("Read the code to learn the stack") <
        workflow.indexOf("ask which language the user knows best")
    );
    const stack = await readFile(join(dir, "markflow/docs/STACK.md"), "utf8");
    assert.ok(stack.includes("## How to choose"));
    assert.ok(stack.includes("What language do you already know"));
  });

  it("tasks tell the user to open the app and try the spec", async (t) => {
    const dir = await tempDir(t);
    await runInit({ target: dir });
    const tasks = await readFile(join(dir, "markflow/TASKS.md"), "utf8");
    assert.ok(tasks.includes("Open the app and try spec 01"));
    const implement = await readFile(
      join(dir, "markflow/.agents/workflows/implement-spec.md"),
      "utf8"
    );
    assert.ok(
      implement.includes("Tell the user the exact command or link to open")
    );
    assert.ok(
      implement.includes("Check the result against the spec in plain words")
    );
    assert.ok(
      implement.includes("mark the spec Done in the spec and in specs/index.md")
    );
  });

  it("AGENTS.md lists Done as a machine keyword", async (t) => {
    const dir = await tempDir(t);
    await runInit({ target: dir });
    const agents = await readFile(join(dir, "AGENTS.md"), "utf8");
    assert.ok(agents.includes("Approved, Draft, Done, and TBD"));
  });

  it("AGENTS.md lists what the user says for each workflow", async (t) => {
    const dir = await tempDir(t);
    await runInit({ target: dir });
    const agents = await readFile(join(dir, "AGENTS.md"), "utf8");
    for (const phrase of [
      "Start onboarding",
      "Resume",
      "Review spec 01",
      "Implement spec 01",
      "Sync docs",
      "Pre-deploy check",
    ]) {
      assert.ok(agents.includes(phrase));
    }
    assert.ok(agents.includes("markflow/.agents/workflows/review-spec.md"));
    assert.ok(agents.includes("markflow/.agents/workflows/sync-docs.md"));
    assert.ok(agents.includes("markflow/.agents/workflows/pre-deploy-check.md"));
  });

  it("markflow README names the three levels", async (t) => {
    const dir = await tempDir(t);
    await runInit({ target: dir });
    const readme = await readFile(join(dir, "markflow/README.md"), "utf8");
    assert.ok(readme.includes("Level 1"));
    assert.ok(readme.includes("Level 2"));
    assert.ok(readme.includes("Level 3"));
    assert.ok(readme.includes("create-feature.md"));
    assert.ok(readme.includes("pre-deploy-check.md"));
  });

  it("init writes detected MCP servers into MCP.md and the marker", async (t) => {
    const dir = await tempDir(t);
    await write(
      dir,
      ".mcp.json",
      JSON.stringify({ mcpServers: { alpha: {}, beta: {} } })
    );
    await runInit({ target: dir });
    const mcp = await readFile(join(dir, "markflow/docs/MCP.md"), "utf8");
    assert.ok(mcp.includes("## Detected servers"));
    assert.ok(mcp.includes("- alpha"));
    assert.ok(mcp.includes("- beta"));
    const marker = JSON.parse(
      await readFile(join(dir, "markflow/.markflow.json"), "utf8")
    );
    assert.deepEqual(marker.discovery.mcpServers, ["alpha", "beta"]);
  });

  it("init leaves MCP.md as the template without MCP config", async (t) => {
    const dir = await tempDir(t);
    await runInit({ target: dir });
    const mcp = await readFile(join(dir, "markflow/docs/MCP.md"), "utf8");
    assert.ok(mcp.includes("- TBD. Purpose. TBD. Env needed. TBD."));
    assert.ok(!mcp.includes("Detected servers"));
  });

  it("init in a monorepo writes the Apps section", async (t) => {
    const dir = await tempDir(t);
    await write(dir, "apps/web/package.json", "{}");
    await write(dir, "apps/api/package.json", "{}");
    await runInit({ target: dir });
    const arch = await readFile(
      join(dir, "markflow/docs/ARCHITECTURE.md"),
      "utf8"
    );
    assert.ok(arch.includes("## Apps"));
    assert.ok(arch.includes("- apps/web. JavaScript."));
    assert.ok(arch.includes("- apps/api. JavaScript."));
  });

  it("single app project gets no Apps section", async (t) => {
    const dir = await tempDir(t);
    await write(dir, "package.json", "{}");
    await runInit({ target: dir });
    const arch = await readFile(
      join(dir, "markflow/docs/ARCHITECTURE.md"),
      "utf8"
    );
    assert.ok(!arch.includes("## Apps"));
  });

  it("init in a monorepo creates per app folders", async (t) => {
    const dir = await tempDir(t);
    await write(dir, "apps/web/package.json", "{}");
    await write(dir, "apps/api/package.json", "{}");
    await runInit({ target: dir });
    for (const app of ["apps/web", "apps/api"]) {
      for (const file of [
        "README.md",
        "TASKS.md",
        "specs/index.md",
        "specs/_template.md",
      ]) {
        const text = await readFile(
          join(dir, "markflow/apps", app, file),
          "utf8"
        );
        assert.ok(text.length > 0);
      }
      const readme = await readFile(
        join(dir, "markflow/apps", app, "README.md"),
        "utf8"
      );
      assert.ok(readme.includes(app));
    }
    await assert.rejects(
      readFile(join(dir, "markflow/apps/_template/README.md"), "utf8")
    );
  });

  it("single app project creates no per app folder", async (t) => {
    const dir = await tempDir(t);
    await write(dir, "package.json", "{}");
    await runInit({ target: dir });
    await assert.rejects(stat(join(dir, "markflow/apps")));
  });

  it("half finished init restores files and keeps user files", async (t) => {
    const dir = await tempDir(t);
    await runInit({ target: dir });
    await rm(join(dir, "markflow/docs/TESTING.md"));
    await rm(join(dir, "markflow/docs/DEPLOY.md"));
    await write(dir, "markflow/docs/PRD.md", "MY OWN PRD\n");
    await runInit({ target: dir });
    const testing = await readFile(
      join(dir, "markflow/docs/TESTING.md"),
      "utf8"
    );
    assert.ok(testing.includes("TESTING.md"));
    const deploy = await readFile(join(dir, "markflow/docs/DEPLOY.md"), "utf8");
    assert.ok(deploy.includes("DEPLOY.md"));
    const prd = await readFile(join(dir, "markflow/docs/PRD.md"), "utf8");
    assert.equal(prd, "MY OWN PRD\n");
  });
});

describe("doctor", () => {
  it("clean repo passes", async (t) => {
    const dir = await tempDir(t);
    await runInit({ target: dir });
    const result = await runDoctor({ target: dir });
    assert.equal(result.ok, true);
  });

  it("broken link fails", async (t) => {
    const dir = await tempDir(t);
    await runInit({ target: dir });
    await write(dir, "markflow/docs/PRD.md", "[Missing](docs/NOPE.md)\n");
    const result = await runDoctor({ target: dir });
    assert.equal(result.ok, false);
  });

  it("unlisted spec is a warning only", async (t) => {
    const dir = await tempDir(t);
    await runInit({ target: dir });
    await write(dir, "markflow/specs/99-new.md", "# Spec\n\nStatus\n\nDraft\n");
    const result = await runDoctor({ target: dir });
    assert.equal(result.ok, true);
    assert.ok(result.warnings.some((w) => w.includes("99-new.md")));
  });

  it("spec listed by file name in index passes", async (t) => {
    const dir = await tempDir(t);
    await runInit({ target: dir });
    const index = await readFile(
      join(dir, "markflow/specs/index.md"),
      "utf8"
    );
    assert.ok(index.includes("| ID | File | Title | Status |"));
    assert.ok(index.includes("Write the file name in the File column."));
    await write(
      dir,
      "markflow/specs/01-record-a-sale.md",
      "# Record a sale\n\n## Goal\n\nRecord one sale.\n\n## Acceptance\n\n- The sale is saved.\n\n## Status\n\nDraft\n"
    );
    await write(
      dir,
      "markflow/specs/index.md",
      index.replace(
        "| 01 | TBD | TBD | Draft |",
        "| 01 | 01-record-a-sale.md | Record a sale | Draft |"
      )
    );
    const result = await runDoctor({ target: dir });
    assert.equal(result.ok, true);
    assert.ok(
      !result.warnings.some((w) => w.includes("01-record-a-sale.md"))
    );
  });

  it("spec with a similar name in index still warns", async (t) => {
    const dir = await tempDir(t);
    await runInit({ target: dir });
    await write(
      dir,
      "markflow/specs/login.md",
      "# Login\n\n## Goal\n\nLog in.\n\n## Acceptance\n\n- The user logs in.\n\n## Status\n\nDraft\n"
    );
    const index = await readFile(
      join(dir, "markflow/specs/index.md"),
      "utf8"
    );
    await write(
      dir,
      "markflow/specs/index.md",
      index.replace(
        "| 01 | TBD | TBD | Draft |",
        "| 01 | old-login.md | Old login | Draft |"
      )
    );
    const result = await runDoctor({ target: dir });
    assert.equal(result.ok, true);
    assert.ok(result.warnings.some((w) => w.includes("login.md")));
  });

  it("spec listed as a path passes", async (t) => {
    const dir = await tempDir(t);
    await runInit({ target: dir });
    await write(
      dir,
      "markflow/specs/login.md",
      "# Login\n\n## Goal\n\nLog in.\n\n## Acceptance\n\n- The user logs in.\n\n## Status\n\nDraft\n"
    );
    const index = await readFile(
      join(dir, "markflow/specs/index.md"),
      "utf8"
    );
    await write(
      dir,
      "markflow/specs/index.md",
      index.replace(
        "| 01 | TBD | TBD | Draft |",
        "| 01 | specs/login.md | Login | Draft |"
      )
    );
    const result = await runDoctor({ target: dir });
    assert.equal(result.ok, true);
    assert.ok(!result.warnings.some((w) => w.includes("login.md")));
  });

  it("spec listed as a markdown link passes", async (t) => {
    const dir = await tempDir(t);
    await runInit({ target: dir });
    await write(
      dir,
      "markflow/specs/login.md",
      "# Login\n\n## Goal\n\nLog in.\n\n## Acceptance\n\n- The user logs in.\n\n## Status\n\nDraft\n"
    );
    const index = await readFile(
      join(dir, "markflow/specs/index.md"),
      "utf8"
    );
    await write(
      dir,
      "markflow/specs/index.md",
      index.replace(
        "| 01 | TBD | TBD | Draft |",
        "| 01 | [Login](login.md) | Login | Draft |"
      )
    );
    const result = await runDoctor({ target: dir });
    assert.equal(result.ok, true);
    assert.ok(!result.warnings.some((w) => w.includes("login.md")));
  });

  it("spec listed by title only still warns", async (t) => {
    const dir = await tempDir(t);
    await runInit({ target: dir });
    const index = await readFile(
      join(dir, "markflow/specs/index.md"),
      "utf8"
    );
    await write(
      dir,
      "markflow/specs/01-record-a-sale.md",
      "# Record a sale\n\n## Goal\n\nRecord one sale.\n\n## Acceptance\n\n- The sale is saved.\n\n## Status\n\nDraft\n"
    );
    await write(
      dir,
      "markflow/specs/index.md",
      index.replace(
        "| 01 | TBD | TBD | Draft |",
        "| 01 | TBD | Record a sale | Draft |"
      )
    );
    const result = await runDoctor({ target: dir });
    assert.equal(result.ok, true);
    assert.ok(
      result.warnings.some((w) => w.includes("01-record-a-sale.md"))
    );
  });

  it("warns on empty acceptance in a spec", async (t) => {
    const dir = await tempDir(t);
    await runInit({ target: dir });
    await write(
      dir,
      "markflow/specs/01-test.md",
      "# Test spec\n\n## Goal\n\nDo a thing.\n\n## Acceptance\n\nWrite how you will test this feature. List the main cases.\n\n## Status\n\nDraft\n"
    );
    const index = await readFile(
      join(dir, "markflow/specs/index.md"),
      "utf8"
    );
    await write(dir, "markflow/specs/index.md", index + "\n01-test.md\n");
    const result = await runDoctor({ target: dir });
    assert.equal(result.ok, true);
    assert.ok(
      result.warnings.some((w) => w.includes("01-test.md"))
    );
  });

  it("warns on approved spec with TBD", async (t) => {
    const dir = await tempDir(t);
    await runInit({ target: dir });
    await write(
      dir,
      "markflow/specs/01-test.md",
      "# Test spec\n\n## Goal\n\nDo a thing with TBD parts.\n\n## Acceptance\n\n- The thing works.\n\n## Status\n\nApproved\n"
    );
    const index = await readFile(
      join(dir, "markflow/specs/index.md"),
      "utf8"
    );
    await write(dir, "markflow/specs/index.md", index + "\n01-test.md\n");
    const result = await runDoctor({ target: dir });
    assert.equal(result.ok, true);
    assert.ok(
      result.warnings.some((w) => w.includes("01-test.md"))
    );
  });

  it("Indonesian spec with English keywords passes", async (t) => {
    const dir = await tempDir(t);
    await runInit({ target: dir });
    const agents = await readFile(join(dir, "AGENTS.md"), "utf8");
    assert.ok(agents.includes("Keep these words in English in every doc."));
    await write(
      dir,
      "markflow/specs/01-masuk.md",
      "# Masuk\n\n## Goal\n\nPengguna bisa masuk.\n\n## Acceptance\n\n- Pengguna masuk dengan kata sandi yang benar.\n- Pengguna gagal masuk dengan kata sandi yang salah.\n\n## Status\n\nApproved\n"
    );
    const index = await readFile(
      join(dir, "markflow/specs/index.md"),
      "utf8"
    );
    await write(
      dir,
      "markflow/specs/index.md",
      index.replace(
        "| 01 | TBD | TBD | Draft |",
        "| 01 | 01-masuk.md | Masuk | Approved |"
      )
    );
    const result = await runDoctor({ target: dir });
    assert.equal(result.ok, true);
    assert.ok(!result.warnings.some((w) => w.includes("01-masuk.md")));
    const counts = runCli(["doctor"], dir);
    assert.match(counts.stdout, /1 specs, 0 draft\./);
  });

  it("warns on unknown status value", async (t) => {
    const dir = await tempDir(t);
    await runInit({ target: dir });
    await write(
      dir,
      "markflow/specs/01-test.md",
      "# Test spec\n\n## Goal\n\nDo a thing.\n\n## Acceptance\n\n- The thing works.\n\n## Status\n\nDisetujui\n"
    );
    const index = await readFile(
      join(dir, "markflow/specs/index.md"),
      "utf8"
    );
    await write(dir, "markflow/specs/index.md", index + "\n01-test.md\n");
    const result = await runDoctor({ target: dir });
    assert.equal(result.ok, true);
    assert.ok(result.warnings.some((w) => w.includes("01-test.md")));
    const counts = runCli(["doctor"], dir);
    assert.match(counts.stdout, /1 specs, 0 draft\./);
  });

  it("warns when index status differs from spec status", async (t) => {
    const dir = await tempDir(t);
    await runInit({ target: dir });
    await write(
      dir,
      "markflow/specs/01-test.md",
      "# Test spec\n\n## Goal\n\nDo a thing.\n\n## Acceptance\n\n- The thing works.\n\n## Status\n\nApproved\n"
    );
    await write(
      dir,
      "markflow/specs/index.md",
      "# Specs Index\n\n| ID | File | Title | Status |\n|---|---|---|---|\n| 01 | 01-test.md | Test | Draft |\n"
    );
    const result = await runDoctor({ target: dir });
    assert.equal(result.ok, true);
    assert.ok(result.warnings.includes("markflow/specs/01-test.md"));
  });

  it("no warning when index status matches spec status", async (t) => {
    const dir = await tempDir(t);
    await runInit({ target: dir });
    await write(
      dir,
      "markflow/specs/01-test.md",
      "# Test spec\n\n## Goal\n\nDo a thing.\n\n## Acceptance\n\n- The thing works.\n\n## Status\n\nApproved\n"
    );
    await write(
      dir,
      "markflow/specs/index.md",
      "# Specs Index\n\n| ID | File | Title | Status |\n|---|---|---|---|\n| 01 | 01-test.md | Test | Approved |\n"
    );
    const result = await runDoctor({ target: dir });
    assert.equal(result.ok, true);
    assert.ok(!result.warnings.includes("markflow/specs/01-test.md"));
  });

  it("STACK.md has no preset web rows", async (t) => {
    const dir = await tempDir(t);
    await runInit({ target: dir });
    const text = await readFile(
      join(dir, "markflow/docs/STACK.md"),
      "utf8"
    );
    assert.ok(!text.includes("| Auth |"));
    assert.ok(!text.includes("| Database |"));
    assert.ok(!text.includes("| UI |"));
  });

  it("TASKS.md has a Done section with the move rule", async (t) => {
    const dir = await tempDir(t);
    await runInit({ target: dir });
    const text = await readFile(join(dir, "markflow/TASKS.md"), "utf8");
    assert.ok(text.includes("## Done"));
    assert.ok(text.includes("Move a finished line here from Active"));
  });

  it("index guide has no In Progress status", async (t) => {
    const dir = await tempDir(t);
    await runInit({ target: dir });
    const text = await readFile(
      join(dir, "markflow/specs/index.md"),
      "utf8"
    );
    assert.ok(!text.includes("In Progress"));
  });

  it("approved spec with Draft in a note is not a draft", async (t) => {
    const dir = await tempDir(t);
    await runInit({ target: dir });
    await write(
      dir,
      "markflow/specs/01-test.md",
      "# Test spec\n\n## Goal\n\nDo a thing.\n\n## Acceptance\n\n- The thing works.\n\n## Status\n\nApproved\n\nNote. Draft copy was reviewed by the team.\n"
    );
    const index = await readFile(
      join(dir, "markflow/specs/index.md"),
      "utf8"
    );
    await write(dir, "markflow/specs/index.md", index + "\n01-test.md\n");
    const result = runCli(["doctor"], dir);
    assert.match(result.stdout, /1 specs, 0 draft\./);
  });

  it("warns when language is not answered in PRD", async (t) => {
    const dir = await tempDir(t);
    await runInit({ target: dir });
    await write(
      dir,
      "markflow/docs/PRD.md",
      "Our own product.\n\n## Language\n\n- Conversation language. Indonesian\n- Docs language. TBD\n"
    );
    const result = await runDoctor({ target: dir });
    assert.equal(result.ok, true);
    assert.ok(result.warnings.includes("markflow/docs/PRD.md"));
  });

  it("warns when a language value is empty", async (t) => {
    const dir = await tempDir(t);
    await runInit({ target: dir });
    await write(
      dir,
      "markflow/docs/PRD.md",
      "Our own product.\n\n## Language\n\n- Conversation language. Indonesian\n- Docs language. \n"
    );
    const result = await runDoctor({ target: dir });
    assert.equal(result.ok, true);
    assert.ok(result.warnings.includes("markflow/docs/PRD.md"));
  });

  it("warns when a language line is deleted", async (t) => {
    const dir = await tempDir(t);
    await runInit({ target: dir });
    await write(
      dir,
      "markflow/docs/PRD.md",
      "Our own product.\n\n## Language\n\n- Conversation language. Indonesian\n"
    );
    const result = await runDoctor({ target: dir });
    assert.equal(result.ok, true);
    assert.ok(result.warnings.includes("markflow/docs/PRD.md"));
  });

  it("warns when the Language section is deleted", async (t) => {
    const dir = await tempDir(t);
    await runInit({ target: dir });
    await write(dir, "markflow/docs/PRD.md", "Our own product.\n");
    const result = await runDoctor({ target: dir });
    assert.equal(result.ok, true);
    assert.ok(result.warnings.includes("markflow/docs/PRD.md"));
  });

  it("no language warning when both languages are answered", async (t) => {
    const dir = await tempDir(t);
    await runInit({ target: dir });
    await write(
      dir,
      "markflow/docs/PRD.md",
      "Our own product.\n\n## Language\n\n- Conversation language. Indonesian\n- Docs language. Indonesian\n"
    );
    const result = await runDoctor({ target: dir });
    assert.equal(result.ok, true);
    assert.ok(!result.warnings.includes("markflow/docs/PRD.md"));
  });

  it("warns when PRD is still the template", async (t) => {
    const dir = await tempDir(t);
    await runInit({ target: dir });
    const result = await runDoctor({ target: dir });
    assert.equal(result.ok, true);
    assert.ok(result.warnings.includes("markflow/docs/PRD.md"));
  });

  it("splits the TBD count into now and later", async (t) => {
    const dir = await tempDir(t);
    await runInit({ target: dir });
    const result = runCli(["doctor"], dir);
    assert.match(result.stdout, /10 TBD left to decide now\./);
    assert.match(result.stdout, /33 TBD left for later\./);
    assert.ok(!result.stdout.includes("TBD left in docs"));
  });

  it("hidden TBD in a comment is not counted", async (t) => {
    const dir = await tempDir(t);
    await runInit({ target: dir });
    const prd = await readFile(join(dir, "markflow/docs/PRD.md"), "utf8");
    await write(dir, "markflow/docs/PRD.md", prd + "\n<!-- TBD -->\n");
    const result = runCli(["doctor"], dir);
    assert.match(result.stdout, /10 TBD left to decide now\./);
  });

  it("moves a real spec TBD into the now count", async (t) => {
    const dir = await tempDir(t);
    await runInit({ target: dir });
    await write(
      dir,
      "markflow/specs/01-test.md",
      "# 01 Test\n\n## Status\n\nDraft\n\nTBD\n"
    );
    const result = runCli(["doctor"], dir);
    assert.match(result.stdout, /11 TBD left to decide now\./);
    assert.match(result.stdout, /33 TBD left for later\./);
  });

  it("Done spec is not a draft and gets no warning", async (t) => {
    const dir = await tempDir(t);
    await runInit({ target: dir });
    await write(dir, "src/app.js", "console.log('app');\n");
    await write(
      dir,
      "markflow/specs/01-done.md",
      "# Done spec\n\n## Goal\n\nDo a thing.\n\n## Acceptance\n\n- The thing works.\n\n## Implementation\n\n- src/app.js\n\n## Tests\n\nnpm test\n\n## Status\n\nDone\n"
    );
    const index = await readFile(
      join(dir, "markflow/specs/index.md"),
      "utf8"
    );
    await write(dir, "markflow/specs/index.md", index + "\n01-done.md\n");
    const result = await runDoctor({ target: dir });
    assert.equal(result.ok, true);
    assert.ok(!result.warnings.some((w) => w.includes("01-done.md")));
    const counts = runCli(["doctor"], dir);
    assert.match(counts.stdout, /1 specs, 0 draft\./);
  });

  it("keyword rule line does not count as TBD", async (t) => {
    const dir = await tempDir(t);
    await runInit({ target: dir });
    const before = runCli(["doctor"], dir);
    assert.match(before.stdout, /33 TBD left for later\./);
    await write(
      dir,
      "markflow/docs/EXTRA.md",
      "Keep these words in English in every doc. Status, Acceptance, Approved, Draft, Done, and TBD.\n"
    );
    const after = runCli(["doctor"], dir);
    assert.match(after.stdout, /33 TBD left for later\./);
  });

  it("reference link to an existing file passes", async (t) => {
    const dir = await tempDir(t);
    await runInit({ target: dir });
    await write(
      dir,
      "markflow/docs/PRD.md",
      "See [the architecture][arch].\n\n[arch]: ARCHITECTURE.md\n"
    );
    const result = await runDoctor({ target: dir });
    assert.equal(result.ok, true);
  });

  it("reference link to a missing file errors", async (t) => {
    const dir = await tempDir(t);
    await runInit({ target: dir });
    await write(
      dir,
      "markflow/docs/PRD.md",
      "See [the missing][gone].\n\n[gone]: NOPE.md\n"
    );
    const result = await runDoctor({ target: dir });
    assert.equal(result.ok, false);
  });

  it("collapsed and shortcut reference links resolve", async (t) => {
    const dir = await tempDir(t);
    await runInit({ target: dir });
    await write(
      dir,
      "markflow/docs/PRD.md",
      "See [ARCHITECTURE][] and [Guide].\n\n[ARCHITECTURE]: ARCHITECTURE.md\n[Guide]: ARCHITECTURE.md\n"
    );
    const result = await runDoctor({ target: dir });
    assert.equal(result.ok, true);
  });

  it("broken shortcut reference link errors", async (t) => {
    const dir = await tempDir(t);
    await runInit({ target: dir });
    await write(
      dir,
      "markflow/docs/PRD.md",
      "See [Guide].\n\n[Guide]: NOPE.md\n"
    );
    const result = await runDoctor({ target: dir });
    assert.equal(result.ok, false);
  });

  it("marked instruction left visible warns", async (t) => {
    const dir = await tempDir(t);
    await runInit({ target: dir });
    await write(
      dir,
      "markflow/docs/EXTRA.md",
      "<!-- markflow:instruction: Write a short note here. -->\n\nWrite a short note here.\n"
    );
    const result = await runDoctor({ target: dir });
    assert.equal(result.ok, true);
    assert.ok(result.warnings.includes("markflow/docs/EXTRA.md"));
  });

  it("marker only inside a comment does not warn", async (t) => {
    const dir = await tempDir(t);
    await runInit({ target: dir });
    await write(
      dir,
      "markflow/docs/EXTRA.md",
      "<!-- markflow:instruction: Write a short note here. -->\n"
    );
    const result = await runDoctor({ target: dir });
    assert.equal(result.ok, true);
    assert.ok(!result.warnings.includes("markflow/docs/EXTRA.md"));
  });

  it("warns when instruction text is left visible", async (t) => {
    const dir = await tempDir(t);
    await runInit({ target: dir });
    await write(
      dir,
      "markflow/docs/PRD.md",
      "Our product.\n\nWrite one short paragraph. About the problem.\n"
    );
    const result = await runDoctor({ target: dir });
    assert.equal(result.ok, true);
    assert.ok(result.warnings.includes("markflow/docs/PRD.md"));
  });

  it("hidden instructions do not warn", async (t) => {
    const dir = await tempDir(t);
    await runInit({ target: dir });
    const result = await runDoctor({ target: dir });
    assert.equal(result.ok, true);
    assert.equal(
      result.warnings.filter((w) => w === "markflow/docs/PRD.md").length,
      1
    );
  });

  it("template spec still warns on empty acceptance", async (t) => {
    const dir = await tempDir(t);
    await runInit({ target: dir });
    await write(
      dir,
      "markflow/specs/01-test.md",
      "# Test spec\n\n## Goal\n\n<!-- Write what this feature must do in one or two sentences. -->\n\n- [ ] TBD\n\n## Acceptance\n\n<!-- Write how you will test this feature. List the main cases. -->\n\n## Status\n\nDraft\n"
    );
    const index = await readFile(
      join(dir, "markflow/specs/index.md"),
      "utf8"
    );
    await write(dir, "markflow/specs/index.md", index + "\n01-test.md\n");
    const result = await runDoctor({ target: dir });
    assert.equal(result.ok, true);
    assert.ok(
      result.warnings.some((w) => w.includes("01-test.md"))
    );
  });

  it("doctor passes on a minimal project", async (t) => {
    const dir = await tempDir(t);
    await runInit({ target: dir, minimal: true });
    const result = await runDoctor({ target: dir });
    assert.equal(result.ok, true);
    assert.equal(result.errors.length, 0);
  });

  it("warns when ARCHITECTURE and TASKS are still the template", async (t) => {
    const dir = await tempDir(t);
    await runInit({ target: dir });
    const result = await runDoctor({ target: dir });
    assert.equal(result.ok, true);
    assert.ok(result.warnings.includes("markflow/docs/ARCHITECTURE.md"));
    assert.ok(result.warnings.includes("markflow/TASKS.md"));
  });

  it("no template warnings when all three are filled", async (t) => {
    const dir = await tempDir(t);
    await runInit({ target: dir });
    await write(
      dir,
      "markflow/docs/PRD.md",
      "Our own product.\n\n## Language\n\n- Conversation language. Indonesian\n- Docs language. Indonesian\n"
    );
    await write(dir, "markflow/docs/ARCHITECTURE.md", "Our own stack.\n");
    await write(dir, "markflow/TASKS.md", "Our own tasks.\n");
    const result = await runDoctor({ target: dir });
    assert.equal(result.ok, true);
    assert.ok(!result.warnings.includes("markflow/docs/PRD.md"));
    assert.ok(!result.warnings.includes("markflow/docs/ARCHITECTURE.md"));
    assert.ok(!result.warnings.includes("markflow/TASKS.md"));
  });

  it("no PRD warning when PRD is filled", async (t) => {
    const dir = await tempDir(t);
    await runInit({ target: dir });
    await write(
      dir,
      "markflow/docs/PRD.md",
      "Our own product.\n\n## Language\n\n- Conversation language. Indonesian\n- Docs language. Indonesian\n"
    );
    const result = await runDoctor({ target: dir });
    assert.equal(result.ok, true);
    assert.ok(!result.warnings.includes("markflow/docs/PRD.md"));
  });

  it("placeholder in AGENTS.md fails", async (t) => {
    const dir = await tempDir(t);
    await runInit({ target: dir });
    await write(dir, "AGENTS.md", "{{project_name}}\n");
    const result = await runDoctor({ target: dir });
    assert.equal(result.ok, false);
  });

  it("placeholder in cursor file fails", async (t) => {
    const dir = await tempDir(t);
    await runInit({ target: dir, agent: "cursor" });
    await write(dir, ".cursor/rules/markflow.mdc", "{{project_name}}\n");
    const result = await runDoctor({ target: dir });
    assert.equal(result.ok, false);
  });

  it("old cursorrules file is no longer checked", async (t) => {
    const dir = await tempDir(t);
    await runInit({ target: dir });
    await write(dir, ".cursorrules", "{{project_name}}\n");
    const result = await runDoctor({ target: dir });
    assert.equal(result.ok, true);
  });

  it("corrupt marker fails doctor with a clear error", async (t) => {
    const dir = await tempDir(t);
    await runInit({ target: dir });
    await write(dir, "markflow/.markflow.json", "not json{");
    const result = runCli(["doctor"], dir);
    assert.equal(result.status, 1);
    assert.match(result.stdout, /not valid JSON/);
    assert.ok(!result.stdout.includes("SyntaxError"));
    assert.ok(!result.stdout.includes("OK markflow/.markflow.json"));
    assert.ok(!result.stdout.includes("Doctor found 0 errors"));
  });

  it("marker that parses to a number fails doctor", async (t) => {
    const dir = await tempDir(t);
    await runInit({ target: dir });
    await write(dir, "markflow/.markflow.json", "42");
    const result = await runDoctor({ target: dir });
    assert.equal(result.ok, false);
    assert.ok(result.errors.includes("markflow/.markflow.json"));
  });

  it("missing marker still reports Missing, not corrupt JSON", async (t) => {
    const dir = await tempDir(t);
    await runInit({ target: dir });
    await rm(join(dir, "markflow/.markflow.json"));
    const result = runCli(["doctor"], dir);
    assert.equal(result.status, 1);
    assert.match(result.stdout, /Missing markflow\/.markflow\.json/);
    assert.ok(!result.stdout.includes("not valid JSON"));
  });

  it("warns when ARCHITECTURE language differs from discovery", async (t) => {
    const dir = await tempDir(t);
    await write(dir, "package.json", "{}");
    await runInit({ target: dir });
    const arch = await readFile(
      join(dir, "markflow/docs/ARCHITECTURE.md"),
      "utf8"
    );
    await write(
      dir,
      "markflow/docs/ARCHITECTURE.md",
      arch.replace("- Language. JavaScript", "- Language. Go")
    );
    const result = runCli(["doctor"], dir);
    assert.equal(result.status, 0);
    assert.match(
      result.stdout,
      /Language in ARCHITECTURE\.md differs from discovery/
    );
  });

  it("warns when a listed dependency is gone from the project", async (t) => {
    const dir = await tempDir(t);
    await write(
      dir,
      "package.json",
      JSON.stringify({ dependencies: { alpha: "^1.0.0" } })
    );
    await runInit({ target: dir });
    await write(dir, "package.json", "{}");
    const result = runCli(["doctor"], dir);
    assert.equal(result.status, 0);
    assert.match(
      result.stdout,
      /Dependency alpha listed in STACK\.md not found in project/
    );
  });

  it("no drift warning when docs match discovery", async (t) => {
    const dir = await tempDir(t);
    await write(
      dir,
      "package.json",
      JSON.stringify({ dependencies: { alpha: "^1.0.0" } })
    );
    await runInit({ target: dir });
    const result = runCli(["doctor"], dir);
    assert.equal(result.status, 0);
    assert.ok(!result.stdout.includes("differs from discovery"));
    assert.ok(!result.stdout.includes("not found in project"));
  });

  it("warns when the language line misses a detected stack", async (t) => {
    const dir = await tempDir(t);
    await write(dir, "package.json", "{}");
    await write(dir, "pyproject.toml", "[project]\nname = \"demo\"\n");
    await runInit({ target: dir });
    const arch = await readFile(
      join(dir, "markflow/docs/ARCHITECTURE.md"),
      "utf8"
    );
    await write(
      dir,
      "markflow/docs/ARCHITECTURE.md",
      arch.replace(/^- Language\. .+$/m, "- Language. JavaScript")
    );
    const result = runCli(["doctor"], dir);
    assert.equal(result.status, 0);
    assert.match(
      result.stdout,
      /Stack Python detected but not listed in ARCHITECTURE\.md/
    );
    assert.ok(!result.stdout.includes("differs from discovery"));
  });

  it("no completeness warning when the language line names every stack", async (t) => {
    const dir = await tempDir(t);
    await write(dir, "package.json", "{}");
    await write(dir, "pyproject.toml", "[project]\nname = \"demo\"\n");
    await runInit({ target: dir });
    const result = runCli(["doctor"], dir);
    assert.equal(result.status, 0);
    assert.ok(!result.stdout.includes("detected but not listed"));
  });

  it("strict mode fails the check on warnings", async (t) => {
    const dir = await tempDir(t);
    await runInit({ target: dir });
    const result = await runDoctor({ target: dir, strict: true });
    assert.equal(result.ok, false);
    assert.ok(result.warnings.length > 0);
    const cli = runCli(["doctor", "--strict"], dir);
    assert.equal(cli.status, 1);
    assert.match(cli.stdout, /Strict mode, warnings fail the check/);
  });

  it("strict mode passes a clean project", async (t) => {
    const dir = await tempDir(t);
    await runInit({ target: dir });
    const prd = await readFile(join(dir, "markflow/docs/PRD.md"), "utf8");
    await write(
      dir,
      "markflow/docs/PRD.md",
      prd
        .replace(
          "- Conversation language. TBD",
          "- Conversation language. English"
        )
        .replace("- Docs language. TBD", "- Docs language. English")
    );
    const arch = await readFile(
      join(dir, "markflow/docs/ARCHITECTURE.md"),
      "utf8"
    );
    await write(dir, "markflow/docs/ARCHITECTURE.md", arch + "\nFilled.\n");
    const tasks = await readFile(join(dir, "markflow/TASKS.md"), "utf8");
    await write(dir, "markflow/TASKS.md", tasks + "\nFilled.\n");
    const result = await runDoctor({ target: dir, strict: true });
    assert.equal(result.ok, true);
  });

  it("normal mode still passes with warnings only", async (t) => {
    const dir = await tempDir(t);
    await runInit({ target: dir });
    const result = await runDoctor({ target: dir });
    assert.equal(result.ok, true);
    assert.ok(result.warnings.length > 0);
  });

  it("doctor reports a missing per app TASKS.md", async (t) => {
    const dir = await tempDir(t);
    await write(dir, "apps/web/package.json", "{}");
    await write(dir, "apps/api/package.json", "{}");
    await runInit({ target: dir });
    await rm(join(dir, "markflow/apps/apps/api/TASKS.md"));
    const result = await runDoctor({ target: dir });
    assert.equal(result.ok, false);
    assert.ok(result.errors.includes("markflow/apps/apps/api/TASKS.md"));
  });

  it("doctor checks listing for a per app spec", async (t) => {
    const dir = await tempDir(t);
    await write(dir, "apps/web/package.json", "{}");
    await write(dir, "apps/api/package.json", "{}");
    await runInit({ target: dir });
    await write(
      dir,
      "markflow/apps/apps/api/specs/01-api.md",
      "# API spec\n\n## Goal\n\nDo a thing.\n\n## Acceptance\n\n- The thing works.\n\n## Status\n\nDraft\n"
    );
    const result = await runDoctor({ target: dir });
    assert.ok(
      result.warnings.includes("markflow/apps/apps/api/specs/01-api.md")
    );
  });

  it("fresh init still reports 10 TBD now and 33 TBD later", async (t) => {
    const dir = await tempDir(t);
    await runInit({ target: dir });
    const result = runCli(["doctor"], dir);
    assert.equal(result.status, 0);
    assert.match(result.stdout, /Info 10 TBD left to decide now\./);
    assert.match(result.stdout, /Info 33 TBD left for later\./);
  });

  it("warns when a listed implementation file is missing", async (t) => {
    const dir = await tempDir(t);
    await runInit({ target: dir });
    await write(
      dir,
      "markflow/specs/01-test.md",
      "# Test spec\n\n## Goal\n\nDo a thing.\n\n## Acceptance\n\n- The thing works.\n\n## Implementation\n\n- src/missing.js\n\n## Tests\n\nnpm test\n\n## Status\n\nDraft\n"
    );
    const index = await readFile(
      join(dir, "markflow/specs/index.md"),
      "utf8"
    );
    await write(dir, "markflow/specs/index.md", index + "\n01-test.md\n");
    const result = runCli(["doctor"], dir);
    assert.equal(result.status, 0);
    assert.match(
      result.stdout,
      /Implementation file missing in markflow\/specs\/01-test\.md src\/missing\.js/
    );
  });

  it("warns when a listed test file is missing", async (t) => {
    const dir = await tempDir(t);
    await runInit({ target: dir });
    await write(
      dir,
      "markflow/specs/01-test.md",
      "# Test spec\n\n## Goal\n\nDo a thing.\n\n## Acceptance\n\n- The thing works.\n\n## Tests\n\n- test/missing.test.js\n\n## Status\n\nDraft\n"
    );
    const index = await readFile(
      join(dir, "markflow/specs/index.md"),
      "utf8"
    );
    await write(dir, "markflow/specs/index.md", index + "\n01-test.md\n");
    const result = runCli(["doctor"], dir);
    assert.equal(result.status, 0);
    assert.match(
      result.stdout,
      /Test file missing in markflow\/specs\/01-test\.md test\/missing\.test\.js/
    );
  });

  it("no warning when listed implementation and test files exist", async (t) => {
    const dir = await tempDir(t);
    await runInit({ target: dir });
    await write(dir, "src/app.js", "console.log('app');\n");
    await write(dir, "test/app.test.js", "import test from 'node:test';\n");
    await write(
      dir,
      "markflow/specs/01-test.md",
      "# Test spec\n\n## Goal\n\nDo a thing.\n\n## Acceptance\n\n- The thing works.\n\n## Implementation\n\n- src/app.js\n\n## Tests\n\n- test/app.test.js\n\n## Status\n\nDraft\n"
    );
    const index = await readFile(
      join(dir, "markflow/specs/index.md"),
      "utf8"
    );
    await write(dir, "markflow/specs/index.md", index + "\n01-test.md\n");
    const result = runCli(["doctor"], dir);
    assert.equal(result.status, 0);
    assert.ok(!result.stdout.includes("file missing in"));
  });

  it("no linkage warning when the test names the implementation", async (t) => {
    const dir = await tempDir(t);
    await runInit({ target: dir });
    await write(dir, "src/tasks.js", "export function addTask() {}\n");
    await write(
      dir,
      "test/tasks.test.js",
      "import { addTask } from '../src/tasks.js';\n"
    );
    await write(
      dir,
      "markflow/specs/01-test.md",
      "# Test spec\n\n## Goal\n\nDo a thing.\n\n## Acceptance\n\n- The thing works.\n\n## Implementation\n\n- src/tasks.js\n\n## Tests\n\n- test/tasks.test.js\n\n## Status\n\nDraft\n"
    );
    const index = await readFile(
      join(dir, "markflow/specs/index.md"),
      "utf8"
    );
    await write(dir, "markflow/specs/index.md", index + "\n01-test.md\n");
    const result = runCli(["doctor"], dir);
    assert.equal(result.status, 0);
    assert.ok(!result.stdout.includes("does not reference implementation"));
  });

  it("warns when the test does not name the implementation", async (t) => {
    const dir = await tempDir(t);
    await runInit({ target: dir });
    await write(dir, "src/tasks.js", "export function addTask() {}\n");
    await write(
      dir,
      "test/tasks.test.js",
      "// A test for something else.\n"
    );
    await write(
      dir,
      "markflow/specs/01-test.md",
      "# Test spec\n\n## Goal\n\nDo a thing.\n\n## Acceptance\n\n- The thing works.\n\n## Implementation\n\n- src/tasks.js\n\n## Tests\n\n- test/tasks.test.js\n\n## Status\n\nDraft\n"
    );
    const index = await readFile(
      join(dir, "markflow/specs/index.md"),
      "utf8"
    );
    await write(dir, "markflow/specs/index.md", index + "\n01-test.md\n");
    const result = runCli(["doctor"], dir);
    assert.equal(result.status, 0);
    assert.match(
      result.stdout,
      /Test test\/tasks\.test\.js does not reference implementation in markflow\/specs\/01-test\.md/
    );
  });

  it("no linkage warning when the sections are empty", async (t) => {
    const dir = await tempDir(t);
    await runInit({ target: dir });
    await write(
      dir,
      "markflow/specs/01-test.md",
      "# Test spec\n\n## Goal\n\nDo a thing.\n\n## Acceptance\n\n- The thing works.\n\n## Implementation\n\n## Tests\n\n## Status\n\nDraft\n"
    );
    const index = await readFile(
      join(dir, "markflow/specs/index.md"),
      "utf8"
    );
    await write(dir, "markflow/specs/index.md", index + "\n01-test.md\n");
    const result = runCli(["doctor"], dir);
    assert.equal(result.status, 0);
    assert.ok(!result.stdout.includes("does not reference implementation"));
  });

  it("spec template adds no new TBD to a fresh init", async (t) => {
    const dir = await tempDir(t);
    await runInit({ target: dir });
    const result = runCli(["doctor"], dir);
    assert.match(result.stdout, /10 TBD left to decide now\./);
    assert.match(result.stdout, /33 TBD left for later\./);
  });

  it("warns on a Done spec with no Tests section", async (t) => {
    const dir = await tempDir(t);
    await runInit({ target: dir });
    await write(
      dir,
      "markflow/specs/01-test.md",
      "# Test spec\n\n## Goal\n\nDo a thing.\n\n## Acceptance\n\n- The thing works.\n\n## Status\n\nDone\n"
    );
    const index = await readFile(
      join(dir, "markflow/specs/index.md"),
      "utf8"
    );
    await write(dir, "markflow/specs/index.md", index + "\n01-test.md\n");
    const result = runCli(["doctor"], dir);
    assert.equal(result.status, 0);
    assert.match(
      result.stdout,
      /Done spec has no tests in markflow\/specs\/01-test\.md/
    );
  });

  it("warns on a Done spec with an empty Tests section", async (t) => {
    const dir = await tempDir(t);
    await runInit({ target: dir });
    await write(
      dir,
      "markflow/specs/01-test.md",
      "# Test spec\n\n## Goal\n\nDo a thing.\n\n## Acceptance\n\n- The thing works.\n\n## Tests\n\n<!-- markflow:instruction: List the test files or commands that prove this spec. One per line. -->\n\n## Status\n\nDone\n"
    );
    const index = await readFile(
      join(dir, "markflow/specs/index.md"),
      "utf8"
    );
    await write(dir, "markflow/specs/index.md", index + "\n01-test.md\n");
    const result = runCli(["doctor"], dir);
    assert.equal(result.status, 0);
    assert.match(
      result.stdout,
      /Done spec has no tests in markflow\/specs\/01-test\.md/
    );
  });

  it("warns on an Approved spec with no Acceptance section", async (t) => {
    const dir = await tempDir(t);
    await runInit({ target: dir });
    await write(
      dir,
      "markflow/specs/01-test.md",
      "# Test spec\n\n## Goal\n\nDo a thing.\n\n## Status\n\nApproved\n"
    );
    const index = await readFile(
      join(dir, "markflow/specs/index.md"),
      "utf8"
    );
    await write(dir, "markflow/specs/index.md", index + "\n01-test.md\n");
    const result = runCli(["doctor"], dir);
    assert.equal(result.status, 0);
    assert.match(
      result.stdout,
      /Empty acceptance in markflow\/specs\/01-test\.md/
    );
  });

  it("doctor warns when a listed app dir is gone", async (t) => {
    const dir = await tempDir(t);
    await write(dir, "apps/web/package.json", "{}");
    await write(dir, "apps/api/package.json", "{}");
    await runInit({ target: dir });
    await rm(join(dir, "apps/api"), { recursive: true, force: true });
    const result = runCli(["doctor"], dir);
    assert.equal(result.status, 0);
    assert.match(
      result.stdout,
      /App apps\/api listed in ARCHITECTURE\.md not found/
    );
  });

  it("Done spec with both sections filled gets no warning", async (t) => {
    const dir = await tempDir(t);
    await runInit({ target: dir });
    await write(dir, "src/app.js", "console.log('app');\n");
    await write(
      dir,
      "markflow/specs/01-test.md",
      "# Test spec\n\n## Goal\n\nDo a thing.\n\n## Acceptance\n\n- The thing works.\n\n## Implementation\n\n- src/app.js\n\n## Tests\n\nnpm test\n\n## Status\n\nDone\n"
    );
    const index = await readFile(
      join(dir, "markflow/specs/index.md"),
      "utf8"
    );
    await write(dir, "markflow/specs/index.md", index + "\n01-test.md\n");
    const result = runCli(["doctor"], dir);
    assert.equal(result.status, 0);
    assert.ok(!result.stdout.includes("Done spec has no tests"));
    assert.ok(!result.stdout.includes("Done spec has no implementation"));
    assert.ok(!result.stdout.includes("Empty acceptance in markflow/specs/01-test.md"));
  });

  it("warns on a Done spec with no Implementation section", async (t) => {
    const dir = await tempDir(t);
    await runInit({ target: dir });
    await write(dir, "test/app.test.js", "import test from 'node:test';\n");
    await write(
      dir,
      "markflow/specs/01-test.md",
      "# Test spec\n\n## Goal\n\nDo a thing.\n\n## Acceptance\n\n- The thing works.\n\n## Tests\n\n- test/app.test.js\n\n## Status\n\nDone\n"
    );
    const index = await readFile(
      join(dir, "markflow/specs/index.md"),
      "utf8"
    );
    await write(dir, "markflow/specs/index.md", index + "\n01-test.md\n");
    const result = runCli(["doctor"], dir);
    assert.equal(result.status, 0);
    assert.match(
      result.stdout,
      /Done spec has no implementation in markflow\/specs\/01-test\.md/
    );
  });

  it("counts a Done spec with existing files as verified", async (t) => {
    const dir = await tempDir(t);
    await runInit({ target: dir });
    await write(dir, "src/tasks.js", "export function addTask() {}\n");
    await write(
      dir,
      "test/tasks.test.js",
      "import { addTask } from '../src/tasks.js';\n"
    );
    await write(
      dir,
      "markflow/specs/01-test.md",
      "# Test spec\n\n## Goal\n\nDo a thing.\n\n## Acceptance\n\n- The thing works.\n\n## Implementation\n\n- src/tasks.js\n\n## Tests\n\n- test/tasks.test.js\n\n## Status\n\nDone\n"
    );
    const index = await readFile(
      join(dir, "markflow/specs/index.md"),
      "utf8"
    );
    await write(dir, "markflow/specs/index.md", index + "\n01-test.md\n");
    const result = runCli(["doctor"], dir);
    assert.equal(result.status, 0);
    assert.match(result.stdout, /Info 1 specs verified\./);
  });

  it("does not count a Done spec with a missing test file as verified", async (t) => {
    const dir = await tempDir(t);
    await runInit({ target: dir });
    await write(dir, "src/tasks.js", "export function addTask() {}\n");
    await write(
      dir,
      "markflow/specs/01-test.md",
      "# Test spec\n\n## Goal\n\nDo a thing.\n\n## Acceptance\n\n- The thing works.\n\n## Implementation\n\n- src/tasks.js\n\n## Tests\n\n- test/tasks.test.js\n\n## Status\n\nDone\n"
    );
    const index = await readFile(
      join(dir, "markflow/specs/index.md"),
      "utf8"
    );
    await write(dir, "markflow/specs/index.md", index + "\n01-test.md\n");
    const result = runCli(["doctor"], dir);
    assert.equal(result.status, 0);
    assert.match(result.stdout, /Info 0 specs verified\./);
    assert.match(
      result.stdout,
      /Test file missing in markflow\/specs\/01-test\.md test\/tasks\.test\.js/
    );
  });
});

describe("update", () => {
  it("restores a deleted per app file", async (t) => {
    const dir = await tempDir(t);
    await write(dir, "apps/web/package.json", "{}");
    await write(dir, "apps/api/package.json", "{}");
    await runInit({ target: dir });
    await rm(join(dir, "markflow/apps/apps/api/TASKS.md"));
    const result = await runUpdate({ target: dir });
    assert.equal(result.ok, true);
    assert.ok(result.restored > 0);
    const text = await readFile(
      join(dir, "markflow/apps/apps/api/TASKS.md"),
      "utf8"
    );
    assert.ok(text.includes("apps/api"));
    await assert.rejects(stat(join(dir, "markflow/apps/_template")));
  });

  it("keeps a file the user wrote before init", async (t) => {
    const dir = await tempDir(t);
    await write(dir, "markflow/docs/PRD.md", "MY OWN PRD TEXT\n");
    await runInit({ target: dir });
    const before = await readFile(join(dir, "markflow/docs/PRD.md"), "utf8");
    assert.equal(before, "MY OWN PRD TEXT\n");
    const result = await runUpdate({ target: dir });
    assert.equal(result.ok, true);
    assert.equal(result.updated, 0);
    assert.equal(result.skipped, 1);
    assert.equal(result.kept, 3);
    const after = await readFile(join(dir, "markflow/docs/PRD.md"), "utf8");
    assert.equal(after, "MY OWN PRD TEXT\n");
  });

  it("keeps filled ARCHITECTURE.md and STACK.md on update", async (t) => {
    const dir = await tempDir(t);
    await write(dir, "package.json", "{}");
    await runInit({ target: dir });
    const archBefore = await readFile(
      join(dir, "markflow/docs/ARCHITECTURE.md"),
      "utf8"
    );
    assert.ok(archBefore.includes("- Language. JavaScript"));
    const stackBefore = await readFile(
      join(dir, "markflow/docs/STACK.md"),
      "utf8"
    );
    assert.ok(stackBefore.includes("Detected stacks"));
    const result = await runUpdate({ target: dir });
    assert.equal(result.ok, true);
    assert.equal(result.updated, 0);
    assert.equal(result.skipped, 0);
    assert.equal(result.kept, 3);
    const archAfter = await readFile(
      join(dir, "markflow/docs/ARCHITECTURE.md"),
      "utf8"
    );
    assert.ok(archAfter.includes("- Language. JavaScript"));
    const stackAfter = await readFile(
      join(dir, "markflow/docs/STACK.md"),
      "utf8"
    );
    assert.ok(stackAfter.includes("Detected stacks"));
  });

  it("untouched user owned file is kept, not skipped", async (t) => {
    const dir = await tempDir(t);
    await write(dir, "package.json", "{}");
    await runInit({ target: dir, minimal: true });
    const result = runCli(["update", "--preview"], dir);
    assert.ok(
      result.stdout.includes("Kept docs/ARCHITECTURE.md, user owned.")
    );
    assert.ok(
      !result.stdout.includes("Skipped docs/ARCHITECTURE.md")
    );
  });

  it("restores ARCHITECTURE.md when missing", async (t) => {
    const dir = await tempDir(t);
    await write(dir, "package.json", "{}");
    await runInit({ target: dir });
    await rm(join(dir, "markflow/docs/ARCHITECTURE.md"));
    const result = await runUpdate({ target: dir });
    assert.equal(result.ok, true);
    assert.equal(result.restored, 1);
    const arch = await readFile(
      join(dir, "markflow/docs/ARCHITECTURE.md"),
      "utf8"
    );
    assert.ok(arch.includes("- Language. TBD"));
  });

  it("restores a deleted file and skips a modified file", async (t) => {
    const dir = await tempDir(t);
    await runInit({ target: dir });
    await rm(join(dir, "markflow/docs/PRD.md"));
    await write(dir, "markflow/TASKS.md", "my own notes\n");
    const result = await runUpdate({ target: dir });
    assert.equal(result.ok, true);
    assert.equal(result.restored, 1);
    assert.equal(result.skipped, 1);
    assert.equal(result.kept, 3);
    const tasks = await readFile(join(dir, "markflow/TASKS.md"), "utf8");
    assert.equal(tasks, "my own notes\n");
  });

  it("update keeps a minimal project minimal", async (t) => {
    const dir = await tempDir(t);
    await runInit({ target: dir, minimal: true });
    const result = await runUpdate({ target: dir });
    assert.equal(result.ok, true);
    await assert.rejects(
      readFile(join(dir, "markflow/docs/STACK.md"), "utf8")
    );
  });

  it("preview changes nothing", async (t) => {
    const dir = await tempDir(t);
    await runInit({ target: dir });
    await rm(join(dir, "markflow/docs/PRD.md"));
    const result = await runUpdate({ target: dir, preview: true });
    assert.equal(result.preview, true);
    await assert.rejects(readFile(join(dir, "markflow/docs/PRD.md"), "utf8"));
  });

  it("keeps a file that left the template", async (t) => {
    const dir = await tempDir(t);
    await runInit({ target: dir });
    const markerPath = join(dir, "markflow/.markflow.json");
    const marker = JSON.parse(await readFile(markerPath, "utf8"));
    marker.files["docs/OLD.md"] = "abc123";
    await writeFile(markerPath, JSON.stringify(marker, null, 2));
    const result = await runUpdate({ target: dir });
    assert.equal(result.kept, 4);
  });

  it("no marker fails", async (t) => {
    const dir = await tempDir(t);
    const result = await runUpdate({ target: dir });
    assert.equal(result.ok, false);
  });

  it("restores a deleted agent file", async (t) => {
    const dir = await tempDir(t);
    await runInit({ target: dir, agent: "claude" });
    await rm(join(dir, "CLAUDE.md"));
    const result = await runUpdate({ target: dir });
    assert.equal(result.restored, 1);
    const text = await readFile(join(dir, "CLAUDE.md"), "utf8");
    assert.ok(text.length > 0);
  });

  it("corrupt marker fails update with a clear error", async (t) => {
    const dir = await tempDir(t);
    await runInit({ target: dir });
    await write(dir, "markflow/.markflow.json", "not json{");
    const result = runCli(["update"], dir);
    assert.equal(result.status, 1);
    assert.match(result.stdout, /not valid JSON/);
    assert.ok(!result.stdout.includes("SyntaxError"));
  });

  it("old version marker prints a note on update", async (t) => {
    const dir = await tempDir(t);
    await runInit({ target: dir });
    const markerPath = join(dir, "markflow/.markflow.json");
    const marker = JSON.parse(await readFile(markerPath, "utf8"));
    marker.methodology = "0.1.0";
    await writeFile(markerPath, JSON.stringify(marker, null, 2));
    const result = runCli(["update"], dir);
    assert.equal(result.status, 0);
    assert.match(result.stdout, /differs from CLI version/);
  });

  it("update on an old marker prints the migrated line and bumps the marker", async (t) => {
    const dir = await tempDir(t);
    await runInit({ target: dir });
    const markerPath = join(dir, "markflow/.markflow.json");
    const marker = JSON.parse(await readFile(markerPath, "utf8"));
    marker.methodology = "0.1.0";
    await writeFile(markerPath, JSON.stringify(marker, null, 2));
    const result = runCli(["update"], dir);
    assert.equal(result.status, 0);
    assert.match(result.stdout, /Migrated marker from 0\.1\.0 to 0\.7\.0/);
    const after = JSON.parse(await readFile(markerPath, "utf8"));
    assert.equal(after.methodology, "0.7.0");
  });

  it("preview prints the migrated line and changes no files", async (t) => {
    const dir = await tempDir(t);
    await runInit({ target: dir });
    const markerPath = join(dir, "markflow/.markflow.json");
    const marker = JSON.parse(await readFile(markerPath, "utf8"));
    marker.methodology = "0.1.0";
    await writeFile(markerPath, JSON.stringify(marker, null, 2));
    await rm(join(dir, "markflow/docs/PRD.md"));
    const result = runCli(["update", "--preview"], dir);
    assert.equal(result.status, 0);
    assert.match(result.stdout, /Migrated marker from 0\.1\.0 to 0\.7\.0/);
    await assert.rejects(readFile(join(dir, "markflow/docs/PRD.md"), "utf8"));
    const after = JSON.parse(await readFile(markerPath, "utf8"));
    assert.equal(after.methodology, "0.1.0");
  });
});

describe("parser", () => {
  it("unknown command exits 1 and creates no files", async (t) => {
    const dir = await tempDir(t);
    const result = runCli(["frobnicate"], dir);
    assert.equal(result.status, 1);
    assert.match(result.stdout, /Unknown command/);
    await assert.rejects(readFile(join(dir, "AGENTS.md"), "utf8"));
  });

  it("no args exits 1 and creates no files", async (t) => {
    const dir = await tempDir(t);
    const result = runCli([], dir);
    assert.equal(result.status, 1);
    await assert.rejects(readFile(join(dir, "AGENTS.md"), "utf8"));
  });

  it("--help exits 0", async (t) => {
    const dir = await tempDir(t);
    const result = runCli(["--help"], dir);
    assert.equal(result.status, 0);
    assert.match(result.stdout, /Usage/);
  });

  it("init --minimal exits 0 and marks the project minimal", async (t) => {
    const dir = await tempDir(t);
    const result = runCli(["init", "--minimal"], dir);
    assert.equal(result.status, 0);
    await assert.rejects(
      readFile(join(dir, "markflow/docs/STACK.md"), "utf8")
    );
    const marker = JSON.parse(
      await readFile(join(dir, "markflow/.markflow.json"), "utf8")
    );
    assert.equal(marker.minimal, true);
  });

  it("--version prints the version", async (t) => {
    const dir = await tempDir(t);
    const result = runCli(["--version"], dir);
    assert.equal(result.status, 0);
    assert.equal(result.stdout.trim(), "0.7.0");
  });

  it("corrupt marker fails init with a clear error", async (t) => {
    const dir = await tempDir(t);
    await runInit({ target: dir });
    await write(dir, "markflow/.markflow.json", "not json{");
    const result = runCli(["init"], dir);
    assert.equal(result.status, 1);
    assert.match(result.stdout, /not valid JSON/);
    assert.ok(!result.stdout.includes("SyntaxError"));
  });

  it("existing AGENTS.md is kept and warns", async (t) => {
    const dir = await tempDir(t);
    await write(dir, "AGENTS.md", "MY OWN ROUTER\n");
    const result = runCli(["init"], dir);
    assert.equal(result.status, 0);
    assert.ok(result.stdout.includes("Warning AGENTS.md already exists."));
    assert.ok(result.stdout.includes("Markflow left it alone."));
    const text = await readFile(join(dir, "AGENTS.md"), "utf8");
    assert.equal(text, "MY OWN ROUTER\n");
  });
});

describe("agents", () => {
  it("cursor creates the modern mdc file with frontmatter", async (t) => {
    const dir = await tempDir(t);
    await runInit({ target: dir, agent: "cursor" });
    const text = await readFile(
      join(dir, ".cursor/rules/markflow.mdc"),
      "utf8"
    );
    assert.ok(text.startsWith("---"));
    assert.ok(text.includes("alwaysApply: true"));
    await assert.rejects(readFile(join(dir, ".cursorrules"), "utf8"));
  });

  it("copilot creates its instructions file", async (t) => {
    const dir = await tempDir(t);
    await runInit({ target: dir, agent: "copilot" });
    const text = await readFile(
      join(dir, ".github/copilot-instructions.md"),
      "utf8"
    );
    assert.ok(text.length > 0);
  });

  it("codex creates no extra file", async (t) => {
    const dir = await tempDir(t);
    await runInit({ target: dir, agent: "codex" });
    await assert.rejects(readFile(join(dir, "CLAUDE.md"), "utf8"));
    await assert.rejects(
      readFile(join(dir, ".github/copilot-instructions.md"), "utf8")
    );
  });
});
