import { readFileSync } from "node:fs";
import path from "node:path";
import type { LoadedEntry } from "./loader.ts";
import { isNativeImplementation, supportedLanguages, type SupportedLanguage, type WrittenImplementation } from "../schema/entry.ts";

export type ImplementationLookup =
  | { kind: "written"; language: SupportedLanguage; implementation: WrittenImplementation; source: string }
  | { kind: "native"; language: SupportedLanguage; note: string }
  | { kind: "missing"; availableLanguages: string[]; portableButNotPorted: boolean };

/** Resolves one language of an entry to its source, a native-equivalent note, or a description of why it is absent. */
export function lookupImplementation({ entry, directory }: LoadedEntry, language: string): ImplementationLookup {
  const knownLanguage = (supportedLanguages as readonly string[]).includes(language) ? (language as SupportedLanguage) : undefined;
  const implementation = knownLanguage === undefined ? undefined : entry.implementations[knownLanguage];

  if (knownLanguage === undefined || implementation === undefined) {
    return {
      kind: "missing",
      availableLanguages: Object.keys(entry.implementations),
      portableButNotPorted: knownLanguage !== undefined && (entry.portableTo?.includes(knownLanguage) ?? false),
    };
  }
  if (isNativeImplementation(implementation)) {
    return { kind: "native", language: knownLanguage, note: implementation.native };
  }
  return {
    kind: "written",
    language: knownLanguage,
    implementation,
    source: readFileSync(path.join(directory, implementation.file), "utf8"),
  };
}

export function describeRequirements(entry: LoadedEntry["entry"]): string {
  return Object.entries(entry.requires)
    .map(([name, range]) => `${name} ${range}`)
    .join(", ");
}
