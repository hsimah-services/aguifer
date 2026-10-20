import { statSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { loadEntries } from "../core/loader.ts";
import { compareCopies, type CopyReport } from "../core/outdated.ts";
import { resolveRepositoryRoot } from "../core/repository.ts";
import { scanForSnippetTags } from "../core/scan.ts";

export const outdatedUsage = `agua outdated [path] [--all] [--json]

Scans <path> (default: current directory) for @snippet tags and compares each against the library's current
implementation version for that file's language. Exit 0 when every copy is current, 2 otherwise.
Statuses: current, outdated, ahead (newer than the library), unknown-entry, unknown-language.
--all also lists current copies. --json prints an array of { file, line, entryId, version, status, language, currentVersion }.`;

export function runOutdated(argumentList: string[]): number {
  const { values, positionals } = parseArgs({
    args: argumentList,
    allowPositionals: true,
    options: {
      all: { type: "boolean", default: false },
      json: { type: "boolean", default: false },
    },
  });

  const scanDirectory = path.resolve(positionals[0] ?? ".");
  if (!isDirectory(scanDirectory)) {
    console.error(`${scanDirectory} is not a directory.`);
    return 1;
  }

  const { entries } = loadEntries(resolveRepositoryRoot());
  const reports = compareCopies(scanForSnippetTags(scanDirectory), entries);
  const needsAttention = reports.filter((report) => report.status !== "current");
  const exitCode = needsAttention.length === 0 ? 0 : 2;

  if (values.json) {
    console.log(JSON.stringify(values.all ? reports : needsAttention, null, 2));
    return exitCode;
  }

  for (const report of values.all ? reports : needsAttention) {
    console.log(describeReport(report));
  }
  console.log(`${reports.length} tagged ${reports.length === 1 ? "copy" : "copies"}, ${needsAttention.length} needing attention.`);
  return exitCode;
}

function describeReport(report: CopyReport): string {
  const location = `${report.file}:${report.line}`;
  const copy = `${report.entryId}@${report.version}`;
  switch (report.status) {
    case "current":
      return `${location}  ${copy}  current`;
    case "outdated":
      return `${location}  ${copy}  outdated: library has ${report.language}@${report.currentVersion}  (agua show ${report.entryId} --lang ${report.language})`;
    case "ahead":
      return `${location}  ${copy}  ahead of the library's ${report.language}@${report.currentVersion}`;
    case "unknown-entry":
      return `${location}  ${copy}  unknown entry (renamed, removed, or a typo)`;
    case "unknown-language":
      return `${location}  ${copy}  cannot compare: no written implementation for this file type`;
  }
}

function isDirectory(candidate: string): boolean {
  try {
    return statSync(candidate).isDirectory();
  } catch {
    return false;
  }
}
