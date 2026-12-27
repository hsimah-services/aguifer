import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { parseArgs } from "node:util";
import { loadEntries } from "../cli/src/core/loader.ts";
import { resolveRepositoryRoot } from "../cli/src/core/repository.ts";
import { normalizeVitestReport } from "../cli/src/core/test-results.ts";
import { extensionManifestSchema } from "../cli/src/schema/extension-manifest.ts";
import { testResultsSchema } from "../cli/src/schema/test-results.ts";

const repositoryRoot = resolveRepositoryRoot();
const outputDirectory = path.join(repositoryRoot, "dist/extension");

function runNodeScript(description: string, scriptPath: string, scriptArguments: string[]): void {
  console.log(`\n== ${description}`);
  const result = spawnSync(process.execPath, [path.join(repositoryRoot, scriptPath), ...scriptArguments], { cwd: repositoryRoot, stdio: "inherit" });
  if (result.status !== 0) {
    throw new Error(`${description} failed (${result.error?.message ?? `exit code ${result.status}`})`);
  }
}

function readGit(...gitArguments: string[]): string {
  const result = spawnSync("git", gitArguments, { cwd: repositoryRoot, encoding: "utf8" });
  if (result.status !== 0) {
    throw new Error(`git ${gitArguments.join(" ")} failed: ${result.error?.message ?? result.stderr.trim()}`);
  }
  return result.stdout.trim();
}

/** The manifest and test results name a commit, which is only true when the files on disk match it. */
function requireCleanWorkingTree(allowDirty: boolean): void {
  const changedFiles = readGit("status", "--porcelain");
  if (changedFiles === "") {
    return;
  }
  if (!allowDirty) {
    throw new Error(`the working tree has uncommitted changes. Commit them, or pass --allow-dirty.\n${changedFiles}`);
  }
  console.warn("Warning: building from a dirty working tree, so the recorded commit does not match the contents.");
}

function runTypescriptTests(): unknown {
  const reportDirectory = mkdtempSync(path.join(tmpdir(), "aguifer-test-report-"));
  const reportFile = path.join(reportDirectory, "vitest.json");
  try {
    runNodeScript("TypeScript tests", "node_modules/vitest/vitest.mjs", ["run", "--reporter=default", "--reporter=json", `--outputFile.json=${reportFile}`]);
    return JSON.parse(readFileSync(reportFile, "utf8"));
  } finally {
    rmSync(reportDirectory, { recursive: true, force: true });
  }
}

function writeJson(fileName: string, value: unknown): void {
  writeFileSync(path.join(outputDirectory, fileName), `${JSON.stringify(value, null, 2)}\n`);
}

function buildExtension(allowDirty: boolean): void {
  requireCleanWorkingTree(allowDirty);
  const commit = readGit("rev-parse", "HEAD");
  // Removed first, so a failed build never leaves an older folder that looks finished.
  rmSync(outputDirectory, { recursive: true, force: true });

  runNodeScript("agua build", "cli/bin/agua.js", ["build"]);
  // `agua build` rewrites stale generated files, which would also make the commit untrue.
  requireCleanWorkingTree(allowDirty);

  const results = normalizeVitestReport(runTypescriptTests(), repositoryRoot, loadEntries(repositoryRoot).entries);

  runNodeScript("UI build", "node_modules/vite/bin/vite.js", ["build", "--config", "ui/vite.config.ts", "--mode", "extension", "--outDir", outputDirectory, "--emptyOutDir"]);

  const { version } = JSON.parse(readFileSync(path.join(repositoryRoot, "package.json"), "utf8")) as { version: string };
  writeJson("test-results.json", testResultsSchema.parse({ schemaVersion: 1, commit, generatedAt: new Date().toISOString(), results }));
  writeJson(
    "extension.json",
    extensionManifestSchema.parse({
      manifestVersion: 1,
      name: "aguifer",
      version,
      title: "Aguifer",
      description: "Solved, reusable code snippets for agents and people.",
      defaultMount: "/agua",
      source: { repository: "https://github.com/hsimah-services/aguifer", commit },
    }),
  );
  console.log(`\nBuilt aguifer ${version} at ${commit.slice(0, 7)} into ${path.relative(repositoryRoot, outputDirectory)}/`);
}

try {
  const { values } = parseArgs({ options: { "allow-dirty": { type: "boolean", default: false } } });
  buildExtension(values["allow-dirty"]);
} catch (error) {
  console.error(`\nextension:build: ${(error as Error).message}`);
  process.exitCode = 1;
}
