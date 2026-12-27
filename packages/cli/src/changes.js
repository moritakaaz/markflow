// Change checks compare code changes against spec changes.
// Code that changed with no spec change means the docs may be stale.
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const exec = promisify(execFile);

const CODE_EXTS = [
  ".js", ".ts", ".jsx", ".tsx", ".mjs", ".cjs", ".vue", ".svelte",
  ".py", ".go", ".rs", ".java", ".kt", ".rb", ".php", ".cs", ".swift",
  ".c", ".h", ".cpp", ".hpp", ".sh", ".sql", ".html", ".css", ".scss",
];

const CODE_NAMES = [
  "package.json", "composer.json", "go.mod", "Cargo.toml",
  "pyproject.toml", "requirements.txt", "Dockerfile",
];

export function isSpecFile(path) {
  if (!path.startsWith("markflow/specs/") || !path.endsWith(".md")) {
    return false;
  }
  const name = path.split("/").pop();
  return name !== "index.md" && name !== "_template.md";
}

export function isTestFile(path) {
  return /(^|\/)(test|tests|spec|__tests__)\//.test(path) ||
    /\.(test|spec)\.[a-z]+$/.test(path) ||
    /_test\.[a-z]+$/.test(path);
}

export function isCodeFile(path) {
  if (path.startsWith("markflow/") || path.endsWith(".md")) {
    return false;
  }
  const name = path.split("/").pop();
  if (CODE_NAMES.includes(name)) {
    return true;
  }
  return CODE_EXTS.some((ext) => path.endsWith(ext));
}

async function git(root, args) {
  const { stdout } = await exec("git", args, { cwd: root });
  return stdout;
}

// Files changed in the staged set, or between base and head.
// With no base and no staged flag, the working tree counts.
export async function changedFiles(root, options = {}) {
  let out;
  if (options.staged) {
    out = await git(root, ["diff", "--cached", "--name-only"]);
  } else if (options.base) {
    const head = options.head || "HEAD";
    out = await git(root, ["diff", "--name-only", options.base + "..." + head]);
  } else {
    const tracked = await git(root, ["diff", "--name-only", "HEAD"]);
    const untracked = await git(root, [
      "ls-files", "--others", "--exclude-standard",
    ]);
    out = tracked + untracked;
  }
  return [...new Set(out.split("\n").map((line) => line.trim()).filter(Boolean))].sort();
}

async function skipRequested(root, options) {
  if (process.env.MARKFLOW_SKIP_SPEC_CHECK === "1") {
    return true;
  }
  if (options.staged || !options.base) {
    return false;
  }
  try {
    const head = options.head || "HEAD";
    const message = await git(root, ["log", "-1", "--format=%B", head]);
    return message.includes("[skip-spec]");
  } catch {
    return false;
  }
}

export async function runCheckChanges(options = {}) {
  const root = options.target || process.cwd();
  let files;
  try {
    files = await changedFiles(root, options);
  } catch {
    console.log("Error check-changes needs a git repo and a valid base ref.");
    return { ok: false, code: [], specs: [] };
  }
  const code = files.filter(isCodeFile);
  const specs = files.filter(isSpecFile);
  if (code.length === 0) {
    console.log("OK No code files changed. No spec change needed.");
    return { ok: true, code, specs };
  }
  if (specs.length > 0) {
    console.log("OK Code and spec both changed. " + code.length + " code, " + specs.length + " spec.");
    return { ok: true, code, specs };
  }
  if (await skipRequested(root, options)) {
    console.log("OK Spec check skipped for " + code.length + " code files.");
    return { ok: true, code, specs, skipped: true };
  }
  console.log("Error Code changed with no spec change.");
  for (const file of code) {
    console.log("  " + file);
  }
  console.log("Update a spec in markflow/specs, or start one with markflow spec new \"Title\" --from-diff.");
  console.log("For a change that needs no spec, add [skip-spec] to the commit message.");
  return { ok: false, code, specs };
}
