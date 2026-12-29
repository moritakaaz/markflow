#!/usr/bin/env node
// Entry point for the markflow command.
import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { runCheckChanges } from "./changes.js";
import { runDoctor } from "./doctor.js";
import { runHookInstall } from "./hook.js";
import { runInit } from "./init.js";
import { runSpecNew } from "./spec.js";
import { runSync } from "./sync.js";

const HELP = [
  "Usage",
  "  markflow init [--agent generic|claude|codex|cursor|copilot] [--minimal]",
  "  markflow doctor [--strict]",
  "  markflow check-changes [--base <ref>] [--head <ref>] [--staged]",
  "  markflow spec new \"Title\" [--from-diff] [--base <ref>] [--staged]",
  "  markflow sync [\"Title\"] [--base <ref>] [--staged]",
  "  markflow hook install [--force]",
  "  markflow --help",
  "  markflow --version",
].join("\n");

function parseAgent(args) {
  const idx = args.indexOf("--agent");
  if (idx !== -1 && args[idx + 1]) {
    return args[idx + 1];
  }
  const eq = args.find((a) => a.startsWith("--agent="));
  if (eq) {
    return eq.slice("--agent=".length);
  }
  return "generic";
}

function flagValue(args, name) {
  const idx = args.indexOf(name);
  if (idx !== -1 && args[idx + 1]) {
    return args[idx + 1];
  }
  const eq = args.find((a) => a.startsWith(name + "="));
  return eq ? eq.slice(name.length + 1) : undefined;
}

async function printVersion() {
  const srcDir = dirname(fileURLToPath(import.meta.url));
  const pkg = JSON.parse(await readFile(join(srcDir, "../package.json"), "utf8"));
  console.log(pkg.version);
}

const args = process.argv.slice(2);
if (args.length === 0) {
  console.log(HELP);
  process.exitCode = 1;
} else if (args[0] === "--help" || args[0] === "-h") {
  console.log(HELP);
} else if (args[0] === "--version" || args[0] === "-v") {
  await printVersion();
} else if (args[0] === "doctor") {
  const result = await runDoctor({ strict: args.includes("--strict") });
  process.exitCode = result.ok ? 0 : 1;
} else if (args[0] === "init") {
  const result = await runInit({
    agent: parseAgent(args.slice(1)),
    minimal: args.includes("--minimal"),
  });
  process.exitCode = result.ok === false ? 1 : 0;
} else if (args[0] === "check-changes") {
  const result = await runCheckChanges({
    base: flagValue(args, "--base"),
    head: flagValue(args, "--head"),
    staged: args.includes("--staged"),
  });
  process.exitCode = result.ok ? 0 : 1;
} else if (args[0] === "spec" && args[1] === "new") {
  const rest = args.slice(2);
  const words = [];
  for (let i = 0; i < rest.length; i += 1) {
    if (rest[i] === "--base" || rest[i] === "--head") {
      i += 1;
    } else if (!rest[i].startsWith("--")) {
      words.push(rest[i]);
    }
  }
  const title = words.join(" ");
  const result = await runSpecNew({
    title,
    fromDiff: args.includes("--from-diff"),
    base: flagValue(args, "--base"),
    staged: args.includes("--staged"),
  });
  process.exitCode = result.ok ? 0 : 1;
} else if (args[0] === "sync") {
  const rest = args.slice(1);
  const words = [];
  for (let i = 0; i < rest.length; i += 1) {
    if (rest[i] === "--base" || rest[i] === "--head") {
      i += 1;
    } else if (!rest[i].startsWith("--")) {
      words.push(rest[i]);
    }
  }
  const result = await runSync({
    title: words.join(" "),
    base: flagValue(args, "--base"),
    staged: args.includes("--staged"),
  });
  process.exitCode = result.ok ? 0 : 1;
} else if (args[0] === "hook" && args[1] === "install") {
  const result = await runHookInstall({ force: args.includes("--force") });
  process.exitCode = result.ok ? 0 : 1;
} else {
  console.log("Unknown command " + args[0] + ".");
  console.log(HELP);
  process.exitCode = 1;
}
