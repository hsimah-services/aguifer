import type { LoadedEntry } from "../../cli/src/core/loader.ts";
import type { UiData, UiEntry } from "../../cli/src/core/ui-data.ts";
import entriesJson from "./generated/entries.json?raw";

// Parsed from raw text rather than imported as JSON: a bundler JSON import would turn an own `__proto__` key in the
// shared vectors into a prototype assignment.
export const uiData: UiData = JSON.parse(entriesJson);

export function findEntry(entryId: string): UiEntry | undefined {
  return uiData.entries.find((uiEntry) => uiEntry.entry.id === entryId);
}

/** Adapts UI entries to the shape the CLI's search expects, so the UI and `agua search` rank identically. */
export function asSearchable(uiEntries: readonly UiEntry[]): LoadedEntry[] {
  return uiEntries.map((uiEntry) => ({ entry: uiEntry.entry, directory: "", folderId: uiEntry.entry.id, readmeBody: uiEntry.readmeBody }));
}
