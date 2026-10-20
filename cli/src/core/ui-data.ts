import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import type { LoadedEntry } from "./loader.ts";
import { listPorts, type PortReport } from "./ports.ts";
import { readVectors } from "./validate.ts";
import { isNativeImplementation, type Entry, type SupportedLanguage } from "../schema/entry.ts";
import type { VectorsFile } from "../schema/vectors.ts";

export const uiDataRelativePath = "ui/src/generated/entries.json";

/** Everything the UI needs about one entry, so the browser never touches the filesystem layout. */
export type UiEntry = {
  entry: Entry;
  readmeBody: string;
  sources: Partial<Record<SupportedLanguage, { source: string; testSource: string }>>;
  vectors?: VectorsFile;
  /** Path of the optional interactive demo relative to `entries/`, e.g. `react/use-boolean/demo.tsx`. */
  demoPath?: string;
  ports: PortReport[];
};

export type UiData = { entries: UiEntry[] };

export function renderUiData(loadedEntries: readonly LoadedEntry[]): string {
  const ports = listPorts(loadedEntries);
  const entries = loadedEntries.map((loaded): UiEntry => {
    const sources: UiEntry["sources"] = {};
    for (const [language, implementation] of Object.entries(loaded.entry.implementations) as [SupportedLanguage, (typeof loaded.entry.implementations)[SupportedLanguage] & object][]) {
      if (!isNativeImplementation(implementation)) {
        sources[language] = {
          source: readFileSync(path.join(loaded.directory, implementation.file), "utf8"),
          testSource: readFileSync(path.join(loaded.directory, implementation.test), "utf8"),
        };
      }
    }
    const demoFile = path.join(loaded.directory, "demo.tsx");
    return {
      entry: loaded.entry,
      readmeBody: loaded.readmeBody,
      sources,
      vectors: readVectors(loaded).vectors,
      demoPath: existsSync(demoFile) ? `${loaded.entry.id}/demo.tsx` : undefined,
      ports: ports.filter((report) => report.id === loaded.entry.id),
    };
  });
  return `${JSON.stringify({ entries } satisfies UiData, null, 2)}\n`;
}
