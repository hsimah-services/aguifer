import path from "node:path";
import type { LoadedEntry } from "./loader.ts";
import type { SnippetTag } from "./scan.ts";
import { compareSemanticVersions } from "./version.ts";
import { isNativeImplementation, type SupportedLanguage } from "../schema/entry.ts";

export type CopyStatus = "current" | "outdated" | "ahead" | "unknown-entry" | "unknown-language";

export type CopyReport = SnippetTag & {
  status: CopyStatus;
  language?: SupportedLanguage;
  /** Version of the library's implementation for this language, when known. */
  currentVersion?: string;
};

/** Candidate languages per file extension, in preference order. `.php` may be PHP or Hack. */
const languagesByExtension: Record<string, SupportedLanguage[]> = {
  ".ts": ["typescript"],
  ".tsx": ["typescript"],
  ".mts": ["typescript"],
  ".cts": ["typescript"],
  ".php": ["php", "hack"],
  ".hack": ["hack"],
  ".hh": ["hack"],
  ".cs": ["csharp"],
};

/** Compares each found tag against the library's current implementation version for that file's language. */
export function compareCopies(tags: readonly SnippetTag[], loadedEntries: readonly LoadedEntry[]): CopyReport[] {
  const entriesById = new Map(loadedEntries.map((loaded) => [loaded.entry.id, loaded.entry]));

  return tags.map((tag): CopyReport => {
    const entry = entriesById.get(tag.entryId);
    if (entry === undefined) {
      return { ...tag, status: "unknown-entry" };
    }

    const candidateLanguages = languagesByExtension[path.extname(tag.file).toLowerCase()] ?? [];
    const language = candidateLanguages.find((candidate) => {
      const implementation = entry.implementations[candidate];
      return implementation !== undefined && !isNativeImplementation(implementation);
    });
    const implementation = language === undefined ? undefined : entry.implementations[language];
    if (language === undefined || implementation === undefined || isNativeImplementation(implementation)) {
      return { ...tag, status: "unknown-language" };
    }

    const difference = compareSemanticVersions(tag.version, implementation.version);
    const status: CopyStatus = difference === 0 ? "current" : difference < 0 ? "outdated" : "ahead";
    return { ...tag, status, language, currentVersion: implementation.version };
  });
}
