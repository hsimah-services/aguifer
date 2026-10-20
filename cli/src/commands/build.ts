import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { renderGeneratedFiles } from "../core/generated.ts";
import { loadEntries } from "../core/loader.ts";
import { renderUiData, uiDataRelativePath } from "../core/ui-data.ts";
import { formatProblem, hasErrors } from "../core/problem.ts";
import { resolveRepositoryRoot } from "../core/repository.ts";
import { validateEntries } from "../core/validate.ts";

export const buildUsage = `agua build [--check]

Validates every entry (frontmatter schema, files, @snippet tags, vectors), then regenerates
INDEX.md, schema/*.json and the UI data (ui/src/generated, gitignored). With --check, writes nothing and fails if generated files are stale.`;

export function runBuild(argumentList: string[]): number {
  const { values } = parseArgs({ args: argumentList, options: { check: { type: "boolean", default: false } } });
  const repositoryRoot = resolveRepositoryRoot();

  const { entries, problems: loadProblems } = loadEntries(repositoryRoot);
  const problems = [...loadProblems, ...validateEntries(entries)];
  for (const problem of problems) {
    console.error(formatProblem(problem));
  }
  if (hasErrors(problems)) {
    console.error("Build failed: fix the errors above.");
    return 2;
  }

  const generatedFiles = renderGeneratedFiles(entries);

  if (values.check) {
    const staleFiles = generatedFiles.filter(({ relativePath, contents }) => {
      const absolutePath = path.join(repositoryRoot, relativePath);
      return !existsSync(absolutePath) || readFileSync(absolutePath, "utf8") !== contents;
    });
    if (staleFiles.length > 0) {
      console.error(`Stale generated files: ${staleFiles.map((file) => file.relativePath).join(", ")}. Run \`agua build\`.`);
      return 2;
    }
    console.log(`OK: ${entries.length} entries valid, generated files up to date.`);
    return 0;
  }

  for (const { relativePath, contents } of generatedFiles) {
    const absolutePath = path.join(repositoryRoot, relativePath);
    mkdirSync(path.dirname(absolutePath), { recursive: true });
    writeFileSync(absolutePath, contents);
  }
  // UI data embeds sources and READMEs, so it is gitignored and not part of --check; the UI build regenerates it.
  const uiDataPath = path.join(repositoryRoot, uiDataRelativePath);
  mkdirSync(path.dirname(uiDataPath), { recursive: true });
  writeFileSync(uiDataPath, renderUiData(entries));

  console.log(`Built ${entries.length} entries: ${[...generatedFiles.map((file) => file.relativePath), uiDataRelativePath].join(", ")}`);
  return 0;
}
