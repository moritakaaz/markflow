// Files init --minimal creates. Everything else stays out.
// Paths are relative to the project root.
export const MINIMAL_FILES = [
  "AGENTS.md",
  "markflow/README.md",
  "markflow/TASKS.md",
  "markflow/docs/PRD.md",
  "markflow/docs/ARCHITECTURE.md",
  "markflow/specs/index.md",
  "markflow/specs/_template.md",
];

// Files doctor checks in a minimal project.
export const MINIMAL_REQUIRED = [
  "AGENTS.md",
  "markflow/README.md",
  "markflow/TASKS.md",
  "markflow/docs/PRD.md",
  "markflow/docs/ARCHITECTURE.md",
  "markflow/specs/index.md",
  "markflow/.markflow.json",
];

// Templates can hold minimal and full blocks. Init keeps one
// kind and drops the other, so a minimal project never points
// at a file that init did not create.
export function renderVariant(text, minimal) {
  const drop = minimal ? "full" : "minimal";
  const keep = minimal ? "minimal" : "full";
  return text
    .replace(
      new RegExp(
        "<!-- markflow:" + drop + " -->[\\s\\S]*?<!-- /markflow:" + drop + " -->\\n?",
        "g"
      ),
      ""
    )
    .replace(new RegExp("<!-- /?markflow:" + keep + " -->\\n?", "g"), "");
}
