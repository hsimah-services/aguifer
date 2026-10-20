import { parseArgs } from "node:util";
import { describeRequirements, lookupImplementation } from "../core/implementation.ts";
import { loadEntries, type LoadedEntry } from "../core/loader.ts";
import { resolveRepositoryRoot } from "../core/repository.ts";
import { isNativeImplementation } from "../schema/entry.ts";

export const showUsage = `agua show <id> [--lang <language>]

Without --lang: metadata, available languages and the entry README.
With --lang: the full source (docblock and @snippet tag included) on stdout; the header goes to stderr.`;

export function runShow(argumentList: string[]): number {
  const { values, positionals } = parseArgs({
    args: argumentList,
    allowPositionals: true,
    options: { lang: { type: "string" } },
  });

  const [entryId] = positionals;
  if (entryId === undefined) {
    console.error(showUsage);
    return 1;
  }

  const { entries } = loadEntries(resolveRepositoryRoot());
  const loaded = entries.find((candidate) => candidate.entry.id === entryId);
  if (loaded === undefined) {
    console.error(`No entry "${entryId}". Run \`agua search <query>\` to find ids.`);
    return 1;
  }

  return values.lang === undefined ? showEntry(loaded) : showImplementation(loaded, values.lang);
}

function showEntry({ entry, readmeBody }: LoadedEntry): number {
  console.log(`${entry.id}@${entry.version}`);
  console.log(entry.summary);
  console.log("");
  console.log(`Use when: ${entry.useWhen.join("; ")}`);
  if (entry.notFor.length > 0) {
    console.log(`Not for: ${entry.notFor.join("; ")}`);
  }
  if (entry.aliases.length > 0) {
    console.log(`Aliases: ${entry.aliases.join(", ")}`);
  }
  const requirements = describeRequirements(entry);
  if (requirements !== "") {
    console.log(`Requires: ${requirements}`);
  }
  console.log(entry.portableTo !== undefined ? `Portable to: ${entry.portableTo.join(", ")}` : "Portable: no");

  console.log("");
  console.log("Implementations:");
  for (const [language, implementation] of Object.entries(entry.implementations)) {
    console.log(
      isNativeImplementation(implementation)
        ? `  ${language}: native — ${implementation.native}`
        : `  ${language}: ${implementation.version} (${implementation.file})`,
    );
  }

  console.log("");
  console.log(readmeBody.trim());
  return 0;
}

function showImplementation(loaded: LoadedEntry, language: string): number {
  const { entry } = loaded;
  const lookup = lookupImplementation(loaded, language);

  if (lookup.kind === "missing") {
    console.error(`${entry.id} has no ${language} implementation. Available: ${lookup.availableLanguages.join(", ")}.`);
    if (lookup.portableButNotPorted) {
      console.error("It is portable to this language but not ported yet; see the propose-snippet skill.");
    }
    return 1;
  }
  if (lookup.kind === "native") {
    console.log(`${entry.id}: ${language} has a native equivalent, so no snippet is provided.`);
    console.log(lookup.note);
    return 0;
  }

  // Header goes to stderr so stdout is pure source and can be redirected straight into a file.
  console.error(`${entry.id} ${language}@${lookup.implementation.version} (conforms to contract ${lookup.implementation.conformsTo})`);
  const requirements = describeRequirements(entry);
  if (requirements !== "") {
    console.error(`Requires: ${requirements}`);
  }
  process.stdout.write(lookup.source);
  return 0;
}
