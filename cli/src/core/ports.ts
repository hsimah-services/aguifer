import type { LoadedEntry } from "./loader.ts";
import { compareSemanticVersions } from "./version.ts";
import { isNativeImplementation, type SupportedLanguage } from "../schema/entry.ts";

export type PortStatus = "missing" | "stale" | "current" | "native";

export type PortReport = {
  id: string;
  language: SupportedLanguage;
  status: PortStatus;
  entryVersion: string;
  /** Implementation version, when one is written. */
  implementationVersion?: string;
  /** Contract version the implementation was verified against, when one is written. */
  conformsTo?: string;
};

/**
 * The porting work queue. For each portable entry and each language in `portableTo`:
 * `missing` (nothing yet), `stale` (conformsTo is behind the entry version), `current`, or `native` (nothing to write).
 * Entries marked `portable: false` produce no rows.
 */
export function listPorts(loadedEntries: readonly LoadedEntry[]): PortReport[] {
  const reports: PortReport[] = [];
  for (const { entry } of loadedEntries) {
    for (const language of entry.portableTo ?? []) {
      const implementation = entry.implementations[language];
      const base = { id: entry.id, language, entryVersion: entry.version };

      if (implementation === undefined) {
        reports.push({ ...base, status: "missing" });
      } else if (isNativeImplementation(implementation)) {
        reports.push({ ...base, status: "native" });
      } else {
        const isStale = compareSemanticVersions(implementation.conformsTo, entry.version) < 0;
        reports.push({
          ...base,
          status: isStale ? "stale" : "current",
          implementationVersion: implementation.version,
          conformsTo: implementation.conformsTo,
        });
      }
    }
  }
  return reports;
}
