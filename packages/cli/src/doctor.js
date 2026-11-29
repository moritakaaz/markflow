// Doctor checks a repo for missing Markflow files.
// It reports errors, warnings, and info.
// Errors fail the check. Warnings and info do not.
import { readdir, readFile, stat } from "node:fs/promises";
import { basename, dirname, join, resolve } from "node:path";
import { findTemplatesDir } from "./templates.js";
import { MINIMAL_REQUIRED } from "./minimal.js";
import { discover } from "./discover.js";

const REQUIRED = [
  "AGENTS.md",
  "markflow/README.md",
  "markflow/TASKS.md",
  "markflow/CHANGELOG.md",
  "markflow/docs/PRD.md",
  "markflow/docs/ARCHITECTURE.md",
  "markflow/docs/CODING_STANDARDS.md",
  "markflow/docs/STACK.md",
  "markflow/docs/TESTING.md",
  "markflow/specs/index.md",
  "markflow/.markflow.json",
];

const AGENT_FILES = ["CLAUDE.md", ".cursor/rules/markflow.mdc"];

// TBD in these files blocks the start. TBD in other docs can wait.
const TBD_NOW = [
  "markflow/docs/PRD.md",
  "markflow/docs/ARCHITECTURE.md",
  "markflow/docs/STACK.md",
  "markflow/TASKS.md",
];

function isTbdNow(rel) {
  if (TBD_NOW.includes(rel)) {
    return true;
  }
  return (
    rel.startsWith("markflow/specs/") &&
    !rel.endsWith("/index.md") &&
    !rel.endsWith("/_template.md")
  );
}

async function walk(dir, out) {
  let entries;
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const entry of entries) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      await walk(full, out);
      continue;
    }
    if (entry.name.endsWith(".md")) {
      out.push(full);
    }
  }
}

// First sentence of each fill-in instruction in the templates.
// The full lines live inside HTML comments in the templates.
// A doc that still shows one of these as visible text was not filled in.
const INSTRUCTIONS = [
  "Write one short paragraph.",
  "List the main users.",
  "List the core features.",
  "List what this project will not do.",
  "Write how you will know this project works.",
  "Write what discovery found.",
  "Write where code lives.",
  "Write how a request or a job moves through the system.",
  "Add one row per library.",
  "Add one entry per term.",
  "Write what you test at each level.",
  "Write the exact command to run tests.",
  "List the edge cases that often break.",
  "Write your naming pattern here.",
  "Write your function format here.",
  "Write the order of parts in a file here.",
  "List the main entities.",
  "Write how entities link to each other.",
  "Write the rules for data.",
  "Write how schema changes are made and tested.",
  "Write how auth works.",
  "List each endpoint with method, path, request, and response.",
  "Write the shared rules.",
  "Write the steps from main branch to production.",
  "List the env vars that are required.",
  "Write how to roll back a bad release.",
  "Add one entry per server.",
  "Write how the master config in `.agents/mcp.json` is copied to your AI tool.",
  "Write what this feature must do in one or two sentences.",
  "Write who uses this feature.",
  "List what must be true when this feature is done.",
  "List what this feature will not do.",
  "Write how you will test this feature.",
  "Write the decision in one sentence.",
  "Write why this decision was needed.",
  "List the options you considered.",
  "Write what you picked and why.",
  "Write Draft or Approved.",
  "Write the picked stack and the main reason.",
];

// Remove HTML comments, so hidden instructions do not count as visible text.
function stripComments(text) {
  return text.replace(/<!--[\s\S]*?-->/g, "");
}

// Lines of one ## section, or null when the section is missing.
function sectionLines(text, heading) {
  const lines = text.split("\n");
  const start = lines.findIndex((line) => line.trim() === "## " + heading);
  if (start === -1) {
    return null;
  }
  const out = [];
  for (let i = start + 1; i < lines.length; i += 1) {
    if (lines[i].startsWith("## ")) {
      break;
    }
    out.push(lines[i]);
  }
  return out;
}

// A line looks like a path when it starts with a letter, a dot, or a
// slash, and it holds a slash or ends with a code or test extension.
// A plain sentence or a command such as npm test is not a path.
const PATH_EXTS = [
  ".js",
  ".ts",
  ".jsx",
  ".tsx",
  ".mjs",
  ".cjs",
  ".py",
  ".go",
  ".rs",
  ".java",
  ".kt",
  ".rb",
  ".php",
  ".cs",
  ".sh",
  ".json",
  ".yaml",
  ".yml",
  ".toml",
  ".sql",
  ".html",
  ".css",
  ".md",
];

function looksLikePath(line) {
  const trimmed = line
    .trim()
    .replace(/^[-*]\s+/, "")
    .replace(/^\d+\.\s+/, "");
  if (!/^[A-Za-z._/]/.test(trimmed)) {
    return null;
  }
  if (trimmed.includes("/")) {
    return trimmed;
  }
  if (PATH_EXTS.some((ext) => trimmed.endsWith(ext))) {
    return trimmed;
  }
  return null;
}

// File name without its folder and without its extension.
// src/tasks.js gives tasks. A path with no name gives "".
function baseName(path) {
  const parts = path.split("/");
  const last = parts[parts.length - 1];
  const dot = last.lastIndexOf(".");
  return dot > 0 ? last.slice(0, dot) : last;
}

// A language line is unanswered when it still says TBD or when the
// value after the label is empty.
function languageUnanswered(line) {
  if (line.includes("TBD")) {
    return true;
  }
  const dot = line.indexOf(".");
  if (dot === -1) {
    return false;
  }
  return line.slice(dot + 1).trim() === "";
}

// The Status cell of the index row for one spec file, or null
// when the row is missing or the cell is empty.
function indexStatus(indexText, name) {
  for (const line of indexText.split("\n")) {
    if (!line.includes("|") || !indexLists(line, name)) {
      continue;
    }
    const cells = line.split("|").map((cell) => cell.trim());
    if (cells[0] === "") {
      cells.shift();
    }
    if (cells[cells.length - 1] === "") {
      cells.pop();
    }
    if (cells.length < 2 || cells[0] === "ID") {
      continue;
    }
    const value = cells[cells.length - 1];
    return value === "" ? null : value;
  }
  return null;
}

// A spec counts as listed only when its exact file name appears.
// A substring match would also match old-login.md for login.md.
// A path form such as specs/login.md also counts.
function indexLists(indexText, name) {
  if (indexText.split(/[\s|,()]+/).includes(name)) {
    return true;
  }
  return indexText.includes("/" + name);
}

function findLinks(text) {
  const links = [];
  const inlineRe = /\[[^\]]*\]\(([^)\s]+)\)/g;
  let match;
  while ((match = inlineRe.exec(text)) !== null) {
    links.push(match[1]);
  }
  // Reference style definitions, [label]: url, one per line.
  const defs = new Map();
  const defRe = /^\[([^\]]+)\]:\s*<?([^>\s]+)>?/gm;
  while ((match = defRe.exec(text)) !== null) {
    defs.set(match[1].trim().toLowerCase(), match[2]);
  }
  if (defs.size === 0) {
    return links;
  }
  // Remove definitions and inline links, so the scan below
  // only sees plain bracketed text.
  const rest = text
    .replace(/^\[([^\]]+)\]:\s*<?([^>\s]+)>?/gm, "")
    .replace(/\[[^\]]*\]\(([^)\s]+)\)/g, "");
  // Full [text][label], collapsed [text][], and shortcut [label].
  // A label with no definition is plain text, not a link.
  const refRe = /\[([^\]]+)\](?:\[([^\]]*)\])?/g;
  while ((match = refRe.exec(rest)) !== null) {
    let key;
    if (match[2] === undefined || match[2] === "") {
      key = match[1];
    } else {
      key = match[2];
    }
    const target = defs.get(key.trim().toLowerCase());
    if (target) {
      links.push(target);
    }
  }
  return links;
}

export async function runDoctor(options) {
  const root = (options && options.target) || process.cwd();
  const strict = options && options.strict === true;
  const errors = [];
  const warnings = [];
  let marker = null;
  let markerBad = false;
  let markerText = null;
  try {
    markerText = await readFile(join(root, "markflow/.markflow.json"), "utf8");
  } catch {
    // Missing marker is already reported below.
  }
  if (markerText !== null) {
    try {
      marker = JSON.parse(markerText);
    } catch {
      marker = null;
    }
    if (
      marker === null ||
      typeof marker !== "object" ||
      Array.isArray(marker) ||
      (marker.files !== undefined &&
        (typeof marker.files !== "object" ||
          marker.files === null ||
          Array.isArray(marker.files)))
    ) {
      console.log(
        "Error markflow/.markflow.json is not valid JSON. Fix the file or delete it, then run init again."
      );
      errors.push("markflow/.markflow.json");
      marker = null;
      markerBad = true;
    } else if (!marker.cli || !marker.template || !marker.methodology) {
      console.log("Error Missing version in .markflow.json");
      errors.push("markflow/.markflow.json");
    }
  }
  const required =
    marker && marker.minimal === true ? MINIMAL_REQUIRED : REQUIRED;
  for (const file of required) {
    try {
      await stat(join(root, file));
      // A bad marker already has its own error line, so skip the OK line.
      if (markerBad && file === "markflow/.markflow.json") {
        continue;
      }
      console.log("OK " + file);
    } catch {
      console.log("Error Missing " + file);
      errors.push(file);
    }
  }
  if (marker && marker.files) {
    for (const rel of Object.keys(marker.files)) {
      try {
        await stat(join(root, "markflow", rel));
      } catch {
        console.log("Warning Tracked file missing " + rel);
        warnings.push(rel);
      }
    }
  }
  const mdFiles = [];
  await walk(join(root, "markflow"), mdFiles);
  mdFiles.push(join(root, "AGENTS.md"));
  for (const file of AGENT_FILES) {
    mdFiles.push(join(root, file));
  }
  let tbdNow = 0;
  let tbdLater = 0;
  for (const file of mdFiles) {
    let text;
    try {
      text = await readFile(file, "utf8");
    } catch {
      continue;
    }
    const rel = file.slice(root.length + 1);
    if (text.includes("{{project_name}}")) {
      console.log("Error Placeholder left in " + rel);
      errors.push(rel);
    }
    const visible = stripComments(text);
    for (const phrase of INSTRUCTIONS) {
      if (visible.includes(phrase)) {
        console.log("Warning Instruction text left in " + rel);
        warnings.push(rel);
        break;
      }
    }
    // Marked instructions, <!-- markflow:instruction: ... -->.
    // The text must stay inside the comment.
    const markerRe = /<!--\s*markflow:instruction:\s*([\s\S]*?)\s*-->/g;
    let markerMatch;
    while ((markerMatch = markerRe.exec(text)) !== null) {
      const inner = markerMatch[1].trim();
      if (inner && visible.includes(inner)) {
        console.log("Warning Instruction text left in " + rel);
        warnings.push(rel);
        break;
      }
    }
    // The keyword rule and the sources rule name TBD as a word,
    // so they are not real TBD marks. Skip those lines when counting.
    const counted = visible
      .split("\n")
      .filter(
        (line) =>
          !line.includes("Keep these words in English") &&
          !line.includes("What the code shows. Or TBD")
      )
      .join("\n");
    const count = counted.split("TBD").length - 1;
    if (isTbdNow(rel)) {
      tbdNow += count;
    } else {
      tbdLater += count;
    }
    for (const link of findLinks(text)) {
      if (
        link.startsWith("http") ||
        link.startsWith("#") ||
        link.startsWith("mailto:")
      ) {
        continue;
      }
      const target = link.split("#")[0];
      if (!target) {
        continue;
      }
      const dest = resolve(dirname(file), target);
      try {
        await stat(dest);
      } catch {
        console.log("Error Broken link in " + rel + " to " + target);
        errors.push(rel);
      }
    }
  }
  const stillTemplate = [];
  try {
    const templatesDir = await findTemplatesDir();
    const projectName = (marker && marker.project) || basename(root);
    for (const [rel, label] of [
      ["markflow/docs/PRD.md", "PRD"],
      ["markflow/docs/ARCHITECTURE.md", "ARCHITECTURE"],
      ["markflow/TASKS.md", "TASKS"],
    ]) {
      const templateText = (
        await readFile(join(templatesDir, rel), "utf8")
      )
        .split("{{project_name}}")
        .join(projectName);
      const text = await readFile(join(root, rel), "utf8");
      if (text === templateText) {
        console.log("Warning " + label + " is still the template " + rel);
        warnings.push(rel);
        stillTemplate.push(rel);
      }
    }
  } catch {
    // Template or doc is missing, so skip this check.
  }
  if (stillTemplate.length > 0) {
    console.log("Next. Fill " + stillTemplate[0] + ".");
  }
  if (!stillTemplate.includes("markflow/docs/PRD.md")) {
    try {
      const prdText = await readFile(
        join(root, "markflow/docs/PRD.md"),
        "utf8"
      );
      const language = sectionLines(prdText, "Language");
      const languageMissing =
        language === null ||
        !language.some((line) => line.includes("Conversation language")) ||
        !language.some((line) => line.includes("Docs language")) ||
        language.some(languageUnanswered);
      if (languageMissing) {
        console.log("Warning Language not answered in markflow/docs/PRD.md");
        warnings.push("markflow/docs/PRD.md");
      }
    } catch {
      // Missing PRD is already reported above.
    }
  }
  // Drift checks. Doctor runs discovery once and compares the docs
  // against what discovery can see right now. Both checks warn only.
  try {
    const found = await discover(root);
    if (!stillTemplate.includes("markflow/docs/ARCHITECTURE.md")) {
      try {
        const archText = await readFile(
          join(root, "markflow/docs/ARCHITECTURE.md"),
          "utf8"
        );
        const match = archText.match(/^- Language\. (.+)$/m);
        const language = match ? match[1].trim() : "";
        if (
          language !== "" &&
          !language.includes("TBD") &&
          found.stacks.length > 0 &&
          !found.stacks.some((s) => language.includes(s.name))
        ) {
          console.log(
            "Warning Language in ARCHITECTURE.md differs from discovery"
          );
          warnings.push("markflow/docs/ARCHITECTURE.md");
        }
        // Completeness. A language line that names only one stack
        // still passes the check above. Warn per missing stack.
        if (
          language !== "" &&
          !language.includes("TBD") &&
          found.stacks.length > 0
        ) {
          for (const stack of found.stacks) {
            if (!language.includes(stack.name)) {
              console.log(
                "Warning Stack " +
                  stack.name +
                  " detected but not listed in ARCHITECTURE.md"
              );
              warnings.push("markflow/docs/ARCHITECTURE.md");
            }
          }
        }
      } catch {
        // Missing ARCHITECTURE.md is already reported above.
      }
    }
    try {
      const stackText = await readFile(
        join(root, "markflow/docs/STACK.md"),
        "utf8"
      );
      const listed = sectionLines(stackText, "Detected dependencies");
      if (listed !== null) {
        const names = found.dependencies.map((d) => d.name);
        for (const line of listed) {
          const trimmed = line.trim();
          if (!trimmed.startsWith("- ")) {
            continue;
          }
          const name = trimmed.slice(2).split(" from ")[0].trim();
          if (name && !names.includes(name)) {
            console.log(
              "Warning Dependency " +
                name +
                " listed in STACK.md not found in project"
            );
            warnings.push("markflow/docs/STACK.md");
          }
        }
      }
    } catch {
      // Missing STACK.md is already reported above.
    }
  } catch {
    // Discovery failed, so skip the drift checks.
  }
  // Monorepo apps. A listed app dir must still exist on disk.
  if (!stillTemplate.includes("markflow/docs/ARCHITECTURE.md")) {
    try {
      const archText = await readFile(
        join(root, "markflow/docs/ARCHITECTURE.md"),
        "utf8"
      );
      const apps = sectionLines(archText, "Apps");
      if (apps !== null) {
        for (const line of apps) {
          const match = line.trim().match(/^-\s*([^\s.]+)/);
          if (!match) {
            continue;
          }
          const dir = match[1];
          try {
            await stat(join(root, dir));
          } catch {
            console.log(
              "Warning App " + dir + " listed in ARCHITECTURE.md not found"
            );
            warnings.push("markflow/docs/ARCHITECTURE.md");
          }
        }
      }
    } catch {
      // Missing ARCHITECTURE.md is already reported above.
    }
  }
  let specTotal = 0;
  let specDraft = 0;
  let specVerified = 0;
  // True when a section lists at least one file that exists.
  async function sectionListsFile(text, heading) {
    const section = sectionLines(text, heading);
    if (section === null) {
      return false;
    }
    const lines = stripComments(section.join("\n"))
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line !== "");
    for (const line of lines) {
      const path = looksLikePath(line);
      if (path === null) {
        continue;
      }
      try {
        await stat(join(root, path));
        return true;
      } catch {
        // File is missing, so try the next line.
      }
    }
    return false;
  }
  // Check one spec file against its index.
  // Returns whether the spec is Draft and whether it is verified.
  async function checkSpec(file, indexText) {
    const name = file.split("/").pop();
    const text = await readFile(file, "utf8");
    const rel = file.slice(root.length + 1);
    const status = sectionLines(text, "Status");
    let draft = false;
    if (
      status !== null &&
      status.some((line) => line.trim() === "Draft")
    ) {
      draft = true;
    }
      if (!indexLists(indexText, name)) {
        console.log("Warning Spec not listed in index " + rel);
        warnings.push(rel);
      }
      const specStatus =
        status === null
          ? null
          : stripComments(status.join("\n"))
              .split("\n")
              .map((line) => line.trim())
              .find((line) => line !== "") ?? null;
      const listedStatus = indexStatus(indexText, name);
      if (
        specStatus !== null &&
        listedStatus !== null &&
        specStatus !== listedStatus
      ) {
        console.log("Warning Status differs between index and spec " + rel);
        warnings.push(rel);
      }
      const acceptance = sectionLines(text, "Acceptance");
      const isDone = specStatus === "Done";
      const isApproved = specStatus === "Approved";
      if (acceptance === null) {
        // A missing Acceptance section only warns for specs past Draft.
        // A Draft spec may not have cases yet.
        if (isApproved || isDone) {
          console.log("Warning Empty acceptance in " + rel);
          warnings.push(rel);
        }
      } else {
        const cases = stripComments(acceptance.join("\n"))
          .split("\n")
          .filter((line) => line.trim() !== "");
        if (cases.length === 0) {
          console.log("Warning Empty acceptance in " + rel);
          warnings.push(rel);
        }
      }
      // A Done spec must name its tests.
      if (isDone) {
        const tests = sectionLines(text, "Tests");
        const testLines =
          tests === null
            ? []
            : stripComments(tests.join("\n"))
                .split("\n")
                .map((line) => line.trim())
                .filter((line) => line !== "");
        if (testLines.length === 0) {
          console.log("Warning Done spec has no tests in " + rel);
          warnings.push(rel);
        }
      }
      // A Done spec must name its implementation.
      if (isDone) {
        const impl = sectionLines(text, "Implementation");
        const implLines =
          impl === null
            ? []
            : stripComments(impl.join("\n"))
                .split("\n")
                .map((line) => line.trim())
                .filter((line) => line !== "");
        if (implLines.length === 0) {
          console.log("Warning Done spec has no implementation in " + rel);
          warnings.push(rel);
        }
      }
      // Traceability. A listed code or test file must exist on disk.
      // Empty sections warn nothing. Lines that are not paths are skipped.
      for (const [heading, label] of [
        ["Implementation", "Implementation file missing in "],
        ["Tests", "Test file missing in "],
      ]) {
        const section = sectionLines(text, heading);
        if (section === null) {
          continue;
        }
        const lines = stripComments(section.join("\n"))
          .split("\n")
          .map((line) => line.trim())
          .filter((line) => line !== "");
        for (const line of lines) {
          const path = looksLikePath(line);
          if (path === null) {
            continue;
          }
          try {
            await stat(join(root, path));
          } catch {
            console.log("Warning " + label + rel + " " + path);
            warnings.push(rel);
          }
        }
      }
      // Linkage. A test file must name the code it tests.
      // The check reads the test file, not the code.
      // A missing file is already covered by the check above.
      const implSection = sectionLines(text, "Implementation");
      const testSection = sectionLines(text, "Tests");
      if (implSection !== null && testSection !== null) {
        const implPaths = [];
        for (const line of stripComments(implSection.join("\n"))
          .split("\n")
          .map((line) => line.trim())
          .filter((line) => line !== "")) {
          const path = looksLikePath(line);
          if (path !== null) {
            implPaths.push(path);
          }
        }
        const testPaths = [];
        for (const line of stripComments(testSection.join("\n"))
          .split("\n")
          .map((line) => line.trim())
          .filter((line) => line !== "")) {
          const path = looksLikePath(line);
          if (path !== null) {
            testPaths.push(path);
          }
        }
        const names = implPaths
          .map((p) => baseName(p))
          .filter((n) => n !== "");
        if (
          implPaths.length > 0 &&
          testPaths.length > 0 &&
          names.length > 0
        ) {
          for (const testPath of testPaths) {
            let testText = null;
            try {
              testText = await readFile(join(root, testPath), "utf8");
            } catch {
              testText = null;
            }
            if (testText === null) {
              continue;
            }
            if (!names.some((n) => testText.includes(n))) {
              console.log(
                "Warning Test " +
                  testPath +
                  " does not reference implementation in " +
                  rel
              );
              warnings.push(rel);
            }
          }
        }
      }
      if (
        status !== null &&
        status.some((line) => line.trim() === "Approved") &&
        stripComments(text).includes("TBD")
      ) {
        console.log("Warning Approved spec still has TBD in " + rel);
        warnings.push(rel);
      }
      if (status !== null) {
        const statusLines = stripComments(status.join("\n"))
          .split("\n")
          .map((line) => line.trim())
          .filter((line) => line !== "");
        if (
          statusLines.length > 0 &&
          !statusLines.includes("Draft") &&
          !statusLines.includes("Approved") &&
          !statusLines.includes("Done")
        ) {
          console.log("Warning Unknown status in " + rel);
          warnings.push(rel);
        }
      }
    // A spec is verified when it is Done and both sections
    // list at least one file that exists on disk.
    let verified = false;
    if (specStatus === "Done") {
      verified =
        (await sectionListsFile(text, "Implementation")) &&
        (await sectionListsFile(text, "Tests"));
    }
    return { draft, verified };
  }
  // Check every spec in one specs folder against its index.
  async function checkSpecDir(specDir, indexPath) {
    const specFiles = [];
    await walk(join(root, specDir), specFiles);
    const indexText = await readFile(join(root, indexPath), "utf8");
    for (const file of specFiles) {
      const name = file.split("/").pop();
      if (name === "index.md" || name === "_template.md") {
        continue;
      }
      specTotal += 1;
      const checked = await checkSpec(file, indexText);
      if (checked.draft) {
        specDraft += 1;
      }
      if (checked.verified) {
        specVerified += 1;
      }
    }
  }
  // Per app folders live two levels under markflow/apps,
  // one level for the area and one for the member.
  async function listAppDirs() {
    const out = [];
    let areas = [];
    try {
      areas = await readdir(join(root, "markflow/apps"), {
        withFileTypes: true,
      });
    } catch {
      return out;
    }
    for (const area of areas) {
      if (!area.isDirectory()) {
        continue;
      }
      let members = [];
      try {
        members = await readdir(join(root, "markflow/apps", area.name), {
          withFileTypes: true,
        });
      } catch {
        continue;
      }
      for (const member of members) {
        if (member.isDirectory()) {
          out.push(area.name + "/" + member.name);
        }
      }
    }
    return out;
  }
  try {
    await checkSpecDir("markflow/specs", "markflow/specs/index.md");
  } catch {
    // Missing specs folder is already reported above.
  }
  for (const appDir of await listAppDirs()) {
    const appRel = "markflow/apps/" + appDir;
    for (const file of [appRel + "/TASKS.md", appRel + "/specs/index.md"]) {
      try {
        await stat(join(root, file));
      } catch {
        console.log("Error Missing " + file);
        errors.push(file);
      }
    }
    try {
      await checkSpecDir(appRel + "/specs", appRel + "/specs/index.md");
    } catch {
      // Missing index or specs folder is already reported above.
    }
  }
  console.log("Info " + tbdNow + " TBD left to decide now.");
  console.log("Info " + tbdLater + " TBD left for later.");
  console.log("Info " + specTotal + " specs, " + specDraft + " draft.");
  console.log("Info " + specVerified + " specs verified.");
  if (errors.length === 0 && warnings.length === 0) {
    console.log("Doctor found no issues.");
  } else if (strict) {
    console.log(
      "Doctor found " +
        errors.length +
        " errors, " +
        warnings.length +
        " warnings. Strict mode, warnings fail the check."
    );
  } else {
    console.log(
      "Doctor found " + errors.length + " errors, " + warnings.length + " warnings."
    );
  }
  return {
    ok: errors.length === 0 && (!strict || warnings.length === 0),
    errors,
    warnings,
    issues: errors,
  };
}
