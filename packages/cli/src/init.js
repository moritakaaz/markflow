// Init copies the base templates into a repo.
// It is non-interactive by default.
// It never overwrites an existing file.
import { mkdir, readFile, readdir, stat, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { discover } from "./discover.js";
import { hashText } from "./hash.js";
import { AGENTS } from "./agents.js";
import { findTemplatesDir } from "./templates.js";
import { METHODOLOGY_VERSION, TEMPLATE_VERSION } from "./versions.js";
import { MINIMAL_FILES } from "./minimal.js";

// True when any minimal file lives under this dir.
function underFilter(filter, dirRel) {
  if (!filter) {
    return true;
  }
  const prefix = "markflow/" + dirRel + "/";
  for (const file of filter) {
    if (file.startsWith(prefix)) {
      return true;
    }
  }
  return false;
}

async function copyDir(src, dest, projectName, base, createdPaths, filter) {
  let created = 0;
  const entries = await readdir(src, { withFileTypes: true });
  for (const entry of entries) {
    const srcPath = join(src, entry.name);
    const destPath = join(dest, entry.name);
    if (entry.isDirectory()) {
      const dirRel = destPath.slice(base.length + 1);
      // The per app templates live under apps/_template.
      // Init copies them per member below, never as a folder.
      if (dirRel === "apps") {
        continue;
      }
      if (!underFilter(filter, dirRel)) {
        continue;
      }
      await mkdir(destPath, { recursive: true });
      created += await copyDir(
        srcPath,
        destPath,
        projectName,
        base,
        createdPaths,
        filter
      );
      continue;
    }
    const rel = destPath.slice(base.length + 1);
    if (filter && !filter.has("markflow/" + rel)) {
      continue;
    }
    try {
      await stat(destPath);
      continue;
    } catch {
      // File does not exist yet, so init can create it.
    }
    const text = await readFile(srcPath, "utf8");
    const replaced = text.split("{{project_name}}").join(projectName);
    await mkdir(dirname(destPath), { recursive: true });
    await writeFile(destPath, replaced);
    createdPaths.push(rel);
    created += 1;
  }
  return created;
}

// Fill the ARCHITECTURE.md template with discovery results.
// Throws when the template lines are gone, so a template
// change fails loudly instead of silently skipping the fill.
export function fillArchitecture(text, context) {
  if (
    !text.includes("- Language. TBD") ||
    !text.includes("- Framework. TBD")
  ) {
    throw new Error("ARCHITECTURE.md template changed, fill failed.");
  }
  const names = context.stacks.map((s) => s.name).join(", ");
  const evidence = context.stacks
    .map((s) => s.evidence + " (" + s.confidence + ")")
    .join(", ");
  return text
    .replace("- Language. TBD", "- Language. " + names)
    .replace(
      "- Framework. TBD",
      "- Framework. TBD" +
        "\n- Evidence. " +
        evidence +
        "\n- Monorepo. " +
        (context.monorepo ? "Yes" : "No")
    );
}

export async function runInit(options) {
  const agent = options.agent || "generic";
  if (!(agent in AGENTS)) {
    console.log("Unknown agent.");
    return { agent, copied: 0, ok: false };
  }
  const minimal = options.minimal === true;
  const target = options.target || process.cwd();
  const context = await discover(target);
  // A corrupt marker must fail loudly instead of being silently replaced.
  const markerPath = join(target, "markflow/.markflow.json");
  let markerRaw = null;
  try {
    markerRaw = await readFile(markerPath, "utf8");
  } catch {
    markerRaw = null;
  }
  if (markerRaw !== null) {
    let parsed = null;
    try {
      parsed = JSON.parse(markerRaw);
    } catch {
      parsed = null;
    }
    if (
      parsed === null ||
      typeof parsed !== "object" ||
      Array.isArray(parsed)
    ) {
      console.log(
        "Error markflow/.markflow.json is not valid JSON. Fix the file or delete it, then run init again."
      );
      return { agent, copied: 0, ok: false, minimal };
    }
  }
  const srcDir = dirname(fileURLToPath(import.meta.url));
  const templatesDir = await findTemplatesDir();
  const markflowDest = join(target, "markflow");
  await mkdir(markflowDest, { recursive: true });
  async function exists(path) {
    try {
      await stat(path);
      return true;
    } catch {
      return false;
    }
  }
  const archPath = join(markflowDest, "docs/ARCHITECTURE.md");
  const stackPath = join(markflowDest, "docs/STACK.md");
  const mcpPath = join(markflowDest, "docs/MCP.md");
  const archExisted = await exists(archPath);
  const stackExisted = await exists(stackPath);
  const mcpExisted = await exists(mcpPath);
  const createdPaths = [];
  const created = await copyDir(
    join(templatesDir, "markflow"),
    markflowDest,
    context.projectName,
    markflowDest,
    createdPaths,
    minimal ? new Set(MINIMAL_FILES) : null
  );
  if (context.stacks.length > 0) {
    if (!archExisted) {
      const arch = await readFile(archPath, "utf8");
      let filled = fillArchitecture(arch, context);
      if (
        context.monorepo &&
        context.members &&
        context.members.length > 0
      ) {
        const lines = context.members.map(
          (m) => "- " + m.dir + ". " + m.stacks.join(", ") + "."
        );
        filled += "\n## Apps\n\n" + lines.join("\n") + "\n";
      }
      await writeFile(archPath, filled);
    }
    if (!stackExisted && (await exists(stackPath))) {
      const stack = await readFile(stackPath, "utf8");
      const lines = context.stacks.map(
        (s) => "- " + s.name + " from " + s.evidence + ", confidence " + s.confidence
      );
      let filled =
        stack + "\n## Detected stacks\n\nDiscovery found these stacks.\n\n" + lines.join("\n") + "\n";
      if (context.dependencies.length > 0) {
        const depLines = context.dependencies.map(
          (d) => "- " + d.name + " from " + d.evidence + ", detected"
        );
        filled +=
          "\n## Detected dependencies\n\nDiscovery found these dependencies.\n\n" +
          depLines.join("\n") +
          "\n";
      }
      await writeFile(stackPath, filled);
    }
  }
  if (
    context.mcpServers.length > 0 &&
    !mcpExisted &&
    (await exists(mcpPath))
  ) {
    const mcp = await readFile(mcpPath, "utf8");
    const lines = context.mcpServers.map((s) => "- " + s);
    await writeFile(
      mcpPath,
      mcp +
        "\n## Detected servers\n\nDiscovery found these MCP servers.\n\n" +
        lines.join("\n") +
        "\n"
    );
  }
  // Per app docs. In a monorepo each member gets its own small
  // README, TASKS.md, specs index, and spec template.
  // Init never overwrites a file that already exists.
  if (
    context.monorepo &&
    context.members &&
    context.members.length > 0 &&
    !minimal
  ) {
    const appFiles = [
      "README.md",
      "TASKS.md",
      "specs/index.md",
      "specs/_template.md",
    ];
    for (const member of context.members) {
      for (const file of appFiles) {
        const dest = join(markflowDest, "apps", member.dir, file);
        try {
          await stat(dest);
          continue;
        } catch {
          // File does not exist yet, so init can create it.
        }
        const text = await readFile(
          join(templatesDir, "markflow/apps/_template", file),
          "utf8"
        );
        const replaced = text.split("{{project_name}}").join(member.dir);
        await mkdir(dirname(dest), { recursive: true });
        await writeFile(dest, replaced);
        createdPaths.push("apps/" + member.dir + "/" + file);
      }
    }
  }
  const agentsSrc = join(templatesDir, "AGENTS.md");
  const agentsDest = join(target, "AGENTS.md");
  const rootFiles = {};
  let agentsText = "";
  try {
    await stat(agentsDest);
    console.log("Warning AGENTS.md already exists. Markflow left it alone.");
    console.log("Add the router lines from the template yourself.");
    agentsText = await readFile(agentsDest, "utf8");
  } catch {
    const text = await readFile(agentsSrc, "utf8");
    agentsText = text.split("{{project_name}}").join(context.projectName);
    await writeFile(agentsDest, agentsText);
    rootFiles["AGENTS.md"] = hashText(agentsText);
    console.log("Created AGENTS.md.");
  }
  for (const file of AGENTS[agent]) {
    const agentDest = join(target, file.path);
    try {
      await stat(agentDest);
      console.log(file.path + " already exists.");
      continue;
    } catch {
      // File does not exist yet, so init can create it.
    }
    const content = file.frontmatter
      ? file.frontmatter + "\n" + agentsText
      : agentsText;
    await mkdir(dirname(agentDest), { recursive: true });
    await writeFile(agentDest, content);
    rootFiles[file.path] = hashText(content);
    console.log("Created " + file.path + ".");
  }
  const pkg = JSON.parse(
    await readFile(join(srcDir, "../package.json"), "utf8")
  );
  let marker = null;
  if (markerRaw === null) {
    marker = {
      cli: pkg.version,
      methodology: METHODOLOGY_VERSION,
      template: TEMPLATE_VERSION,
      project: context.projectName,
      agent,
      files: {},
      rootFiles: {},
    };
  } else {
    marker = JSON.parse(markerRaw);
  }
  // An old marker may lack files or rootFiles, or hold the wrong shape.
  // Normalize both before use, so recording hashes never crashes.
  if (
    !marker.files ||
    typeof marker.files !== "object" ||
    Array.isArray(marker.files)
  ) {
    marker.files = {};
  }
  if (
    !marker.rootFiles ||
    typeof marker.rootFiles !== "object" ||
    Array.isArray(marker.rootFiles)
  ) {
    marker.rootFiles = {};
  }
  for (const [path, hash] of Object.entries(rootFiles)) {
    if (!(path in marker.rootFiles)) {
      marker.rootFiles[path] = hash;
    }
  }
  marker.agent = marker.agent || agent;
  marker.minimal = minimal;
  marker.discovery = {
    mode: context.mode,
    stacks: context.stacks,
    manifests: context.manifests,
    monorepo: context.monorepo,
    dependencies: context.dependencies,
    mcpServers: context.mcpServers || [],
  };
  // Record hashes only for files this run created.
  // A file the user wrote before init stays untracked,
  // so update never treats it as a template file.
  for (const rel of createdPaths) {
    marker.files[rel] = hashText(
      await readFile(join(markflowDest, rel), "utf8")
    );
  }
  await writeFile(markerPath, JSON.stringify(marker, null, 2) + "\n");
  let nextStep;
  if (created > 0) {
    console.log("Created markflow folder.");
    nextStep = "Open your AI tool and say: start onboarding.";
    console.log("Next step. " + nextStep);
  } else {
    console.log("markflow folder already exists.");
  }
  return { ...context, agent, copied: created, nextStep, minimal };
}
