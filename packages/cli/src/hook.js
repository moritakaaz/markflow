// Hook install writes a git pre-commit hook.
// The hook runs doctor and the staged spec check before a commit lands.
import { chmod, mkdir, readFile, stat, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";

export const HOOK_TEXT = [
  "#!/bin/sh",
  "# Markflow pre-commit hook. Installed by markflow hook install.",
  "# Set MARKFLOW_BIN to use a local build instead of npx.",
  "BIN=${MARKFLOW_BIN:-npx @moritakaaz/markflow}",
  "$BIN doctor || exit 1",
  "$BIN check-changes --staged || exit 1",
  "",
].join("\n");

export async function runHookInstall(options = {}) {
  const root = options.target || process.cwd();
  // Read .git directly. A worktree .git file points at the real dir.
  let gitDir = join(root, ".git");
  try {
    const info = await stat(gitDir);
    if (!info.isDirectory()) {
      const text = await readFile(gitDir, "utf8");
      const match = text.match(/^gitdir:\s*(.+)$/m);
      if (!match) {
        throw new Error("bad gitdir");
      }
      gitDir = resolve(root, match[1].trim());
    }
  } catch {
    if (!options.quiet) {
      console.log("Error hook install needs a git repo.");
    }
    return { ok: false };
  }
  const hookPath = join(gitDir, "hooks", "pre-commit");
  let existing = null;
  try {
    existing = await readFile(hookPath, "utf8");
  } catch {
    existing = null;
  }
  if (existing === HOOK_TEXT) {
    console.log("OK Markflow pre-commit hook already installed.");
    return { ok: true, path: hookPath };
  }
  if (existing !== null && !options.force) {
    console.log("Error A pre-commit hook already exists. Markflow will not overwrite it.");
    console.log("Add these lines to it, or rerun with --force.");
    console.log("  npx @moritakaaz/markflow doctor");
    console.log("  npx @moritakaaz/markflow check-changes --staged");
    return { ok: false, path: hookPath };
  }
  await mkdir(join(gitDir, "hooks"), { recursive: true });
  await writeFile(hookPath, HOOK_TEXT);
  await chmod(hookPath, 0o755);
  console.log("Installed pre-commit hook at " + hookPath);
  console.log("It runs doctor and check-changes --staged on every commit.");
  return { ok: true, path: hookPath };
}
