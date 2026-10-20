import { existsSync, mkdirSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { describeRequirements, lookupImplementation } from "../core/implementation.ts";
import { loadEntries } from "../core/loader.ts";
import { resolveRepositoryRoot } from "../core/repository.ts";

export const addUsage = `agua add <id> --lang <language> --to <path> [--force]

Writes the implementation, with its docblock and @snippet tag, to <path>. If <path> is an existing directory or
ends with "/", the file keeps its original name. Refuses to overwrite an existing file unless --force.
Adjust imports or the namespace afterwards; leave the docblock and tag intact.`;

export function runAdd(argumentList: string[]): number {
  const { values, positionals } = parseArgs({
    args: argumentList,
    allowPositionals: true,
    options: {
      lang: { type: "string" },
      to: { type: "string" },
      force: { type: "boolean", default: false },
    },
  });

  const [entryId] = positionals;
  if (entryId === undefined || values.lang === undefined || values.to === undefined) {
    console.error(addUsage);
    return 1;
  }

  const { entries } = loadEntries(resolveRepositoryRoot());
  const loaded = entries.find((candidate) => candidate.entry.id === entryId);
  if (loaded === undefined) {
    console.error(`No entry "${entryId}". Run \`agua search <query>\` to find ids.`);
    return 1;
  }

  const lookup = lookupImplementation(loaded, values.lang);
  if (lookup.kind === "missing") {
    console.error(`${entryId} has no ${values.lang} implementation. Available: ${lookup.availableLanguages.join(", ")}.`);
    if (lookup.portableButNotPorted) {
      console.error("It is portable to this language but not ported yet; see the propose-snippet skill.");
    }
    return 1;
  }
  if (lookup.kind === "native") {
    console.error(`${entryId}: ${values.lang} has a native equivalent, so there is nothing to add.\n${lookup.note}`);
    return 1;
  }

  const targetPath = resolveTargetPath(values.to, path.basename(lookup.implementation.file));
  if (existsSync(targetPath) && !values.force) {
    console.error(`${targetPath} already exists. Use --force to overwrite it.`);
    return 1;
  }

  mkdirSync(path.dirname(targetPath), { recursive: true });
  writeFileSync(targetPath, lookup.source);

  console.log(`Wrote ${targetPath} (${entryId} ${lookup.language}@${lookup.implementation.version})`);
  const requirements = describeRequirements(loaded.entry);
  if (requirements !== "") {
    console.log(`Requires: ${requirements}`);
  }
  return 0;
}

function resolveTargetPath(requestedPath: string, implementationFileName: string): string {
  const absolutePath = path.resolve(requestedPath);
  const isDirectory = requestedPath.endsWith("/") || requestedPath.endsWith(path.sep) || (existsSync(absolutePath) && statSync(absolutePath).isDirectory());
  return isDirectory ? path.join(absolutePath, implementationFileName) : absolutePath;
}
