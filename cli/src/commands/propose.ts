import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { entriesDirectoryOf, resolveRepositoryRoot } from "../core/repository.ts";
import { loadEntries } from "../core/loader.ts";
import { scaffoldEntry, scaffoldLanguages, type ScaffoldLanguage } from "../core/scaffold.ts";
import { searchEntries } from "../core/search.ts";

export const proposeUsage = `agua propose <category/slug> [--lang typescript|php] [--not-portable]
                           [--confirm-distinct] [--allow-default-branch]

Scaffolds a new entry for review. Discovery fields start as TODO placeholders, which \`agua build\` rejects until
they are filled in. First checks for near-duplicates and refuses to continue when one is close, unless you pass
--confirm-distinct after reviewing it. Refuses to run on main/master (proposals go on a branch, then a PR).`;

/** Score at or above which an existing entry counts as a probable near-duplicate of the proposed one. */
const nearDuplicateScore = 5;
const defaultBranchNames = new Set(["main", "master"]);

export function runPropose(argumentList: string[]): number {
  const { values, positionals } = parseArgs({
    args: argumentList,
    allowPositionals: true,
    options: {
      lang: { type: "string", default: "typescript" },
      "not-portable": { type: "boolean", default: false },
      "confirm-distinct": { type: "boolean", default: false },
      "allow-default-branch": { type: "boolean", default: false },
    },
  });

  const [entryId] = positionals;
  if (entryId === undefined || !/^[a-z0-9]+(-[a-z0-9]+)*\/[a-z0-9]+(-[a-z0-9]+)*$/.test(entryId)) {
    console.error(proposeUsage);
    return 1;
  }
  if (!(scaffoldLanguages as readonly string[]).includes(values.lang)) {
    console.error(`--lang must be one of: ${scaffoldLanguages.join(", ")}.`);
    return 1;
  }

  const repositoryRoot = resolveRepositoryRoot();

  const branchName = currentBranchName(repositoryRoot);
  if (branchName !== undefined && defaultBranchNames.has(branchName) && !values["allow-default-branch"]) {
    console.error(`You are on ${branchName}. Proposals go on a branch for review: git switch -c propose/${entryId.replace("/", "-")}`);
    return 1;
  }

  const { entries } = loadEntries(repositoryRoot);
  if (entries.some((loaded) => loaded.entry.id === entryId)) {
    console.error(`${entryId} already exists. To change it, edit it and bump its versions (see docs/CONVENTIONS.md).`);
    return 1;
  }

  const slug = entryId.split("/")[1] ?? "";
  const similar = searchEntries(entries, slug.replaceAll("-", " ")).filter((result) => result.score >= nearDuplicateScore);
  if (similar.length > 0 && !values["confirm-distinct"]) {
    console.error(`Possible near-duplicates of ${entryId}:`);
    for (const result of similar) {
      console.error(`  ${result.id}  ${result.summary}`);
    }
    console.error("Extend or alias one of these instead if it covers the need. If this is genuinely distinct, rerun with --confirm-distinct and say why in the PR.");
    return 1;
  }

  const entryDirectory = path.join(entriesDirectoryOf(repositoryRoot), entryId);
  if (existsSync(entryDirectory)) {
    console.error(`${entryDirectory} already exists.`);
    return 1;
  }

  const files = scaffoldEntry({ entryId, language: values.lang as ScaffoldLanguage, portable: !values["not-portable"] });
  for (const file of files) {
    const absolutePath = path.join(entryDirectory, file.relativePath);
    mkdirSync(path.dirname(absolutePath), { recursive: true });
    writeFileSync(absolutePath, file.contents);
  }

  console.log(`Scaffolded ${path.relative(repositoryRoot, entryDirectory)}/:`);
  for (const file of files) {
    console.log(`  ${file.relativePath}`);
  }
  console.log("Next: replace every TODO, implement, write tests, then `agua build` and `agua test`; open a pull request.");
  return 0;
}

/** Current git branch, or undefined when not in a git repository (or git is unavailable). */
function currentBranchName(directory: string): string | undefined {
  try {
    const branch = execFileSync("git", ["symbolic-ref", "--short", "HEAD"], {
      cwd: directory,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
    return branch === "" ? undefined : branch;
  } catch {
    return undefined;
  }
}
