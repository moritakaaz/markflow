// Init copies the base templates into a repo.
// It's non-interactive by default.
// It never overwrites an existing file. Run it again to add
// files that are missing, for example to upgrade a minimal
// project to the full set.
import { mkdir, readFile, readdir, stat, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { discover } from "./discover.js";
import { AGENTS } from "./agents.js";
import { findTemplatesDir } from "./templates.js";
import { MINIMAL_FILES, renderVariant } from "./minimal.js";
import { runHookInstall } from "./hook.js";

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

async function copyDir(src, dest, projectName, base, createdPaths, filter, minimal) {
  let created = 0;
  const entries = await readdir(src, { withFileTypes: true });
  for (const entry of entries) {
    const srcPath = join(src, entry.name);
    const destPath = join(dest, entry.name);
    if (entry.isDirectory()) {
      const dirRel = destPath.slice(base.length + 1);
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
        filter,
        minimal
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
      // File doesn't exist yet, so init can create it.
    }
    const text = await readFile(srcPath, "utf8");
    const replaced = renderVariant(
      text.split("{{project_name}}").join(projectName),
      minimal
    );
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
  // An old marker may hold file hashes. Init ignores them.
  const markerPath = join(target, "markflow/.markflow.json");
  let markerRaw = null;
  try {
    markerRaw = await readFile(markerPath, "utf8");
  } catch {
    markerRaw = null;
  }
  let oldMarker = null;
  if (markerRaw !== null) {
    try {
      oldMarker = JSON.parse(markerRaw);
    } catch {
      oldMarker = null;
    }
    if (
      oldMarker === null ||
      typeof oldMarker !== "object" ||
      Array.isArray(oldMarker)
    ) {
      console.log(
        "Error markflow/.markflow.json isn't valid JSON. Fix the file or delete it, then run init again."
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
  const archExisted = await exists(archPath);
  const createdPaths = [];
  const created = await copyDir(
    join(templatesDir, "markflow"),
    markflowDest,
    context.projectName,
    markflowDest,
    createdPaths,
    minimal ? new Set(MINIMAL_FILES) : null,
    minimal
  );
  // Discovery writes into ARCHITECTURE.md only, and only when
  // this run created it. A file the user edited stays as it's.
  if (!archExisted && (await exists(archPath))) {
    let filled = await readFile(archPath, "utf8");
    if (context.stacks.length > 0) {
      filled = fillArchitecture(filled, context);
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
      const stackLines = context.stacks.map(
        (s) =>
          "- " + s.name + " from " + s.evidence + ", confidence " + s.confidence
      );
      filled +=
        "\n## Detected stacks\n\nDiscovery found these stacks.\n\n" +
        stackLines.join("\n") +
        "\n";
    }
    if (context.dependencies.length > 0) {
      const depLines = context.dependencies.map(
        (d) => "- " + d.name + " from " + d.evidence + ", detected"
      );
      filled +=
        "\n## Detected dependencies\n\nDiscovery found these dependencies.\n\n" +
        depLines.join("\n") +
        "\n";
    }
    if (context.mcpServers.length > 0) {
      const lines = context.mcpServers.map((s) => "- " + s);
      filled +=
        "\n## Detected MCP servers\n\nDiscovery found these MCP servers.\n\n" +
        lines.join("\n") +
        "\n";
    }
    await writeFile(archPath, filled);
  }
  const agentsSrc = join(templatesDir, "AGENTS.md");
  const agentsDest = join(target, "AGENTS.md");
  let agentsText = "";
  try {
    await stat(agentsDest);
    console.log("Warning AGENTS.md already exists. Markflow left it alone.");
    console.log("Add the router lines from the template yourself.");
    agentsText = await readFile(agentsDest, "utf8");
  } catch {
    const text = await readFile(agentsSrc, "utf8");
    agentsText = renderVariant(
      text.split("{{project_name}}").join(context.projectName),
      minimal
    );
    await writeFile(agentsDest, agentsText);
    console.log("Created AGENTS.md.");
  }
  for (const file of AGENTS[agent]) {
    const agentDest = join(target, file.path);
    try {
      await stat(agentDest);
      console.log(file.path + " already exists.");
      continue;
    } catch {
      // File doesn't exist yet, so init can create it.
    }
    const content = file.frontmatter
      ? file.frontmatter + "\n" + agentsText
      : agentsText;
    await mkdir(dirname(agentDest), { recursive: true });
    await writeFile(agentDest, content);
    console.log("Created " + file.path + ".");
  }
  const pkg = JSON.parse(
    await readFile(join(srcDir, "../package.json"), "utf8")
  );
  const marker = {
    version: pkg.version,
    project: (oldMarker && oldMarker.project) || context.projectName,
    agent: (oldMarker && oldMarker.agent) || agent,
    minimal,
    discovery: {
      mode: context.mode,
      stacks: context.stacks,
      manifests: context.manifests,
      monorepo: context.monorepo,
      dependencies: context.dependencies,
      mcpServers: context.mcpServers || [],
    },
  };
  await writeFile(markerPath, JSON.stringify(marker, null, 2) + "\n");
  let nextStep;
  if (created > 0) {
    console.log("Created markflow folder.");
    nextStep = "Open your AI tool and say: start onboarding.";
    console.log("Next step. " + nextStep);
  } else {
    console.log("markflow folder already exists.");
  }
  // Install the pre-commit guard so specs can't be forgotten,
  // even in projects without CI. Silent when there's no git repo
  // or a hook already exists.
  await runHookInstall({ target, quiet: true });
  return { ...context, agent, copied: created, nextStep, minimal };
}
