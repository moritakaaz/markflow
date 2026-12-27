// Spec new starts a numbered spec from the template.
// With from-diff it fills Implementation and Tests from git.
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { changedFiles, isCodeFile, isTestFile } from "./changes.js";

export function slugify(title) {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function fillSection(text, heading, lines) {
  if (lines.length === 0) {
    return text;
  }
  const marker = "## " + heading + "\n";
  const start = text.indexOf(marker);
  if (start === -1) {
    return text + "\n" + marker + "\n" + lines.join("\n") + "\n";
  }
  const after = start + marker.length;
  const next = text.indexOf("\n## ", after);
  const end = next === -1 ? text.length : next;
  const body = "\n" + lines.join("\n") + "\n";
  return text.slice(0, after) + body + text.slice(end);
}

const FALLBACK = [
  "# Spec Template",
  "",
  "## Goal",
  "",
  "## Users",
  "",
  "## Requirements",
  "",
  "- [ ] TBD",
  "",
  "## Out of scope",
  "",
  "- TBD",
  "",
  "## Acceptance",
  "",
  "## Implementation",
  "",
  "## Tests",
  "",
  "## Status",
  "",
  "Draft",
  "",
].join("\n");

export async function runSpecNew(options = {}) {
  const root = options.target || process.cwd();
  const title = (options.title || "").trim();
  if (!title || !slugify(title)) {
    console.log("Error Give the spec a title. Example markflow spec new \"Login page\".");
    return { ok: false };
  }
  const specDir = join(root, "markflow/specs");
  let names;
  try {
    names = await readdir(specDir);
  } catch {
    console.log("Error No markflow/specs folder. Run markflow init first.");
    return { ok: false };
  }
  let highest = 0;
  for (const name of names) {
    const match = name.match(/^(\d+)-/);
    if (match) {
      highest = Math.max(highest, Number(match[1]));
    }
  }
  const id = String(highest + 1).padStart(2, "0");
  const fileName = id + "-" + slugify(title) + ".md";
  if (names.includes(fileName)) {
    console.log("Error Spec already exists markflow/specs/" + fileName);
    return { ok: false };
  }
  let text;
  try {
    text = await readFile(join(specDir, "_template.md"), "utf8");
  } catch {
    text = FALLBACK;
  }
  text = text.replace(/^# .*$/m, "# " + title);
  if (options.fromDiff) {
    let files = [];
    try {
      files = await changedFiles(root, options);
    } catch {
      console.log("Warning Could not read git changes. Spec starts empty.");
    }
    const code = files.filter((file) => isCodeFile(file) && !isTestFile(file));
    const tests = files.filter((file) => isTestFile(file));
    text = fillSection(text, "Implementation", code);
    text = fillSection(text, "Tests", tests);
  }
  await mkdir(specDir, { recursive: true });
  await writeFile(join(specDir, fileName), text, { flag: "wx" });
  // Add the index row. Replace the placeholder row when it is there.
  const indexPath = join(specDir, "index.md");
  try {
    let index = await readFile(indexPath, "utf8");
    const row = "| " + id + " | " + fileName + " | " + title + " | Draft |";
    if (!index.includes(fileName)) {
      if (/^\| 01 \| TBD \| TBD \| Draft \|$/m.test(index)) {
        index = index.replace(/^\| 01 \| TBD \| TBD \| Draft \|$/m, row);
      } else {
        index = index.replace(/\n*$/, "\n") + row + "\n";
      }
      await writeFile(indexPath, index);
    }
  } catch {
    console.log("Warning No specs index to update. Add " + fileName + " by hand.");
  }
  console.log("Created markflow/specs/" + fileName);
  console.log("Fill Goal, Requirements, and Acceptance. Then run markflow doctor.");
  return { ok: true, file: "markflow/specs/" + fileName, id };
}
