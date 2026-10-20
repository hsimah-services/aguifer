import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { errorAt, warningAt, type Problem } from "./problem.ts";
import type { LoadedEntry } from "./loader.ts";
import { placeholderPrefix } from "./scaffold.ts";
import { compareSemanticVersions, highestSemanticVersion } from "./version.ts";
import { isNativeImplementation, type SupportedLanguage, type WrittenImplementation } from "../schema/entry.ts";
import { vectorsFileSchema, type VectorsFile } from "../schema/vectors.ts";

export const vectorsFileName = "vectors.json";

/** Cross-checks that a schema alone cannot express: ids vs folders, files, provenance tags, vectors. */
export function validateEntries(loadedEntries: readonly LoadedEntry[]): Problem[] {
  const problems: Problem[] = [];
  for (const loaded of loadedEntries) {
    problems.push(...validateEntry(loaded));
  }
  problems.push(...findDiscoveryOverlaps(loadedEntries));
  return problems;
}

function validateEntry(loaded: LoadedEntry): Problem[] {
  const { entry, directory, folderId } = loaded;
  const problems: Problem[] = [];

  if (entry.id !== folderId) {
    problems.push(errorAt(folderId, `frontmatter id "${entry.id}" does not match folder path "${folderId}"`));
  }

  problems.push(...findPlaceholders(loaded));

  const highestChangelogVersion = highestSemanticVersion(Object.keys(entry.changelog));
  if (entry.changelog[entry.version] === undefined) {
    problems.push(errorAt(entry.id, `changelog has no entry for current version ${entry.version}`));
  }
  if (highestChangelogVersion !== undefined && compareSemanticVersions(highestChangelogVersion, entry.version) > 0) {
    problems.push(errorAt(entry.id, `changelog lists ${highestChangelogVersion}, which is newer than version ${entry.version}`));
  }

  const writtenImplementations: [SupportedLanguage, WrittenImplementation][] = [];
  for (const [language, implementation] of Object.entries(entry.implementations) as [SupportedLanguage, (typeof entry.implementations)[SupportedLanguage] & object][]) {
    if (isNativeImplementation(implementation)) {
      continue;
    }
    writtenImplementations.push([language, implementation]);
    problems.push(...validateWrittenImplementation(loaded, language, implementation));
  }

  if (entry.portableTo !== undefined) {
    for (const language of Object.keys(entry.implementations) as SupportedLanguage[]) {
      if (!entry.portableTo.includes(language)) {
        problems.push(errorAt(entry.id, `implementation "${language}" is missing from portableTo`));
      }
    }
  }

  if (entry.performance !== undefined) {
    for (const [language, implementation] of writtenImplementations) {
      if (implementation.bench === undefined) {
        problems.push(errorAt(entry.id, `performance claims require a benchmark, but ${language} has no \`bench\` file`));
      }
    }
  }

  problems.push(...validateVectors(loaded));
  return problems;
}

function validateWrittenImplementation(loaded: LoadedEntry, language: SupportedLanguage, implementation: WrittenImplementation): Problem[] {
  const { entry, directory } = loaded;
  const problems: Problem[] = [];

  const referencedFiles: [string, string][] = [
    ["file", implementation.file],
    ["test", implementation.test],
  ];
  if (implementation.bench !== undefined) {
    referencedFiles.push(["bench", implementation.bench]);
  }

  for (const [field, relativePath] of referencedFiles) {
    if (!relativePath.startsWith(`${language}/`)) {
      problems.push(errorAt(entry.id, `${language}.${field} "${relativePath}" must live under ${language}/`));
    }
    if (!existsSync(path.join(directory, relativePath))) {
      problems.push(errorAt(entry.id, `${language}.${field} "${relativePath}" does not exist`));
    }
  }

  if (compareSemanticVersions(implementation.conformsTo, entry.version) > 0) {
    problems.push(errorAt(entry.id, `${language}.conformsTo ${implementation.conformsTo} is newer than entry version ${entry.version}`));
  }

  const implementationPath = path.join(directory, implementation.file);
  if (existsSync(implementationPath)) {
    const expectedTag = `@snippet ${entry.id}@${implementation.version}`;
    const source = readFileSync(implementationPath, "utf8");
    if (!source.includes(expectedTag)) {
      problems.push(errorAt(entry.id, `${implementation.file} is missing provenance tag \`${expectedTag}\``));
    }
  }

  return problems;
}

/** Reads and schema-validates an entry's vectors. Returns a problem list instead of throwing. */
export function readVectors(loaded: LoadedEntry): { vectors?: VectorsFile; problems: Problem[] } {
  const vectorsPath = path.join(loaded.directory, vectorsFileName);
  if (!existsSync(vectorsPath)) {
    return { problems: [] };
  }
  let rawVectors: unknown;
  try {
    rawVectors = JSON.parse(readFileSync(vectorsPath, "utf8"));
  } catch (error) {
    return { problems: [errorAt(loaded.entry.id, `${vectorsFileName} is not valid JSON: ${(error as Error).message}`)] };
  }
  const parsed = vectorsFileSchema.safeParse(rawVectors);
  if (!parsed.success) {
    return {
      problems: parsed.error.issues.map((issue) => errorAt(loaded.entry.id, `${vectorsFileName} ${issue.path.join(".") || "(root)"}: ${issue.message}`)),
    };
  }
  return { vectors: parsed.data, problems: [] };
}

function validateVectors(loaded: LoadedEntry): Problem[] {
  const { entry } = loaded;
  const { vectors, problems } = readVectors(loaded);

  const isPortable = entry.portableTo !== undefined;
  if (vectors === undefined) {
    if (isPortable && problems.length === 0) {
      problems.push(errorAt(entry.id, `portable entries need ${vectorsFileName} (shared test vectors)`));
    }
    return problems;
  }

  if (vectors.entry !== entry.id) {
    problems.push(errorAt(entry.id, `${vectorsFileName} entry "${vectors.entry}" does not match the entry id`));
  }
  if (vectors.version !== entry.version) {
    problems.push(errorAt(entry.id, `${vectorsFileName} version ${vectors.version} does not match entry version ${entry.version}`));
  }
  if (entry.parameters === undefined) {
    problems.push(errorAt(entry.id, "entries with vectors need `parameters` (vector input names in call order)"));
  }
  for (const vectorCase of vectors.cases) {
    const unknownArguments = Object.keys(vectorCase.input).filter((name) => !(entry.parameters ?? []).includes(name));
    if (entry.parameters !== undefined && unknownArguments.length > 0) {
      problems.push(errorAt(entry.id, `vector case "${vectorCase.name}" passes ${unknownArguments.join(", ")}, which is not in \`parameters\``));
    }
    if (vectorCase.name.startsWith(placeholderPrefix)) {
      problems.push(errorAt(entry.id, `vector case "${vectorCase.name}" is still a ${placeholderPrefix} placeholder`));
    }
    if (vectorCase.since !== undefined && compareSemanticVersions(vectorCase.since, entry.version) > 0) {
      problems.push(errorAt(entry.id, `vector case "${vectorCase.name}" has since ${vectorCase.since}, newer than entry version ${entry.version}`));
    }
  }
  return problems;
}

/** Rejects scaffold placeholders so an unfinished `agua propose` entry cannot be merged. */
function findPlaceholders({ entry, readmeBody }: LoadedEntry): Problem[] {
  const discoveryText = [entry.summary, ...entry.useWhen, ...entry.notFor, ...entry.aliases, ...Object.values(entry.changelog)];
  const hasPlaceholder = discoveryText.some((text) => text.startsWith(placeholderPrefix)) || new RegExp(`^${placeholderPrefix}\\b`, "m").test(readmeBody);
  return hasPlaceholder ? [errorAt(entry.id, `README still contains ${placeholderPrefix} placeholders; fill them in`)] : [];
}

/** Warns when two entries claim the same alias, which usually means a near-duplicate. */
function findDiscoveryOverlaps(loadedEntries: readonly LoadedEntry[]): Problem[] {
  const problems: Problem[] = [];
  const entryIdsByAlias = new Map<string, string[]>();
  for (const { entry } of loadedEntries) {
    for (const alias of entry.aliases) {
      const normalizedAlias = alias.toLowerCase();
      entryIdsByAlias.set(normalizedAlias, [...(entryIdsByAlias.get(normalizedAlias) ?? []), entry.id]);
    }
  }
  for (const [alias, entryIds] of entryIdsByAlias) {
    if (entryIds.length > 1) {
      problems.push(warningAt(entryIds.join(", "), `alias "${alias}" is shared; possible near-duplicate entries`));
    }
  }
  return problems;
}
