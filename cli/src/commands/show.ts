import { readFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { loadEntries, type LoadedEntry } from "../core/loader.ts";
import { resolveRepositoryRoot } from "../core/repository.ts";
import { isNativeImplementation, supportedLanguages } from "../schema/entry.ts";

export const showUsage = `agua show <id> [--lang <language>]

Without --lang: metadata, available languages and the entry README.
With --lang: that language's requirements and full source (docblock and @snippet tag included).`;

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
  const requirements = Object.entries(entry.requires);
  if (requirements.length > 0) {
    console.log(`Requires: ${requirements.map(([name, range]) => `${name} ${range}`).join(", ")}`);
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

function showImplementation({ entry, directory }: LoadedEntry, language: string): number {
  const implementation = (entry.implementations as Record<string, (typeof entry.implementations)[keyof typeof entry.implementations]>)[language];

  if (implementation === undefined) {
    const availableLanguages = Object.keys(entry.implementations).join(", ");
    const knownLanguage = (supportedLanguages as readonly string[]).includes(language);
    console.error(`${entry.id} has no ${language} implementation. Available: ${availableLanguages}.`);
    if (knownLanguage && entry.portableTo?.includes(language as (typeof supportedLanguages)[number])) {
      console.error("It is portable to this language but not ported yet; see the propose-snippet skill.");
    }
    return 1;
  }

  if (isNativeImplementation(implementation)) {
    console.log(`${entry.id}: ${language} has a native equivalent, so no snippet is provided.`);
    console.log(implementation.native);
    return 0;
  }

  const requirements = Object.entries(entry.requires);
  // Header goes to stderr so stdout is pure source and can be redirected straight into a file.
  console.error(`${entry.id} ${language}@${implementation.version} (conforms to contract ${implementation.conformsTo})`);
  if (requirements.length > 0) {
    console.error(`Requires: ${requirements.map(([name, range]) => `${name} ${range}`).join(", ")}`);
  }
  process.stdout.write(readFileSync(path.join(directory, implementation.file), "utf8"));
  return 0;
}
