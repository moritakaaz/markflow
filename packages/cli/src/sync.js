// Sync does the boring half of keeping specs current.
// It creates the next spec from the current diff, titles it from
// the last commit when no title is given, marks it Done, and adds
// the TASKS Done line. The agent still writes Goal and Acceptance,
// because the reason for a change can't be read from a diff.
import { execFile } from "node:child_process";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { promisify } from "node:util";
import { runSpecNew } from "./spec.js";

const exec = promisify(execFile);

async function lastCommitTitle(root) {
  try {
    const { stdout } = await exec("git", ["log", "-1", "--pretty=%s"], {
      cwd: root,
    });
    return stdout.trim();
  } catch {
    return "";
  }
}

export async function runSync(options = {}) {
  const root = options.target || process.cwd();
  const title = (options.title || "").trim() || (await lastCommitTitle(root));
  if (!title) {
    console.log(
      "Error No title and no commit to read one from. Example markflow sync \"Login page\"."
    );
    return { ok: false };
  }
  const created = await runSpecNew({ ...options, title, fromDiff: true });
  if (!created.ok) {
    return created;
  }
  // Mark the spec Done in the file and the index.
  const specPath = join(root, created.file);
  let text = await readFile(specPath, "utf8");
  text = text.replace(/^(## Status\n\n)Draft$/m, "$1Done");
  await writeFile(specPath, text);
  const indexPath = join(root, "markflow/specs/index.md");
  try {
    let index = await readFile(indexPath, "utf8");
    index = index.replace(
      new RegExp("(\\| " + created.id + " \\|[^|]+\\|[^|]+\\|) Draft \\|"),
      "$1 Done |"
    );
    await writeFile(indexPath, index);
  } catch {
    // Index warning already printed by spec new.
  }
  // Add the TASKS Done line.
  const tasksPath = join(root, "markflow/TASKS.md");
  try {
    let tasks = await readFile(tasksPath, "utf8");
    const line = "- " + title + ". Spec " + created.id + " is Done";
    if (!tasks.includes(line)) {
      tasks = tasks.replace(/^## Done\n/m, "## Done\n\n" + line + "\n");
      await writeFile(tasksPath, tasks);
    }
  } catch {
    console.log("Warning No markflow/TASKS.md to update.");
  }
  console.log("Synced spec " + created.id + " and TASKS. Write Goal and Acceptance, then run markflow doctor.");
  return { ok: true, file: created.file, id: created.id };
}
