import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { z } from "zod";
import type { LoadedEntry } from "./loader.ts";
import { isNativeImplementation, type SupportedLanguage } from "../schema/entry.ts";

const runnerSchema = z.strictObject({
  /** Command and arguments; `{testDirectory}` is replaced by the entry's language folder, relative to the repo root. */
  command: z.array(z.string().min(1)).min(1),
});

export type RunnerInvocation = {
  entryId: string;
  language: SupportedLanguage;
  command: string;
  args: string[];
};

export function readRunner(repositoryRoot: string, language: SupportedLanguage): z.infer<typeof runnerSchema> | undefined {
  const runnerPath = path.join(repositoryRoot, "runners", `${language}.json`);
  if (!existsSync(runnerPath)) {
    return undefined;
  }
  return runnerSchema.parse(JSON.parse(readFileSync(runnerPath, "utf8")));
}

/** Expands a runner config into concrete invocations, one per written implementation that matches the filters. */
export function buildInvocations(
  repositoryRoot: string,
  loadedEntries: readonly LoadedEntry[],
  filters: { entryId?: string; language?: string },
): { invocations: RunnerInvocation[]; unrunnable: string[] } {
  const invocations: RunnerInvocation[] = [];
  const unrunnable: string[] = [];

  for (const loaded of loadedEntries) {
    if (filters.entryId !== undefined && loaded.entry.id !== filters.entryId) {
      continue;
    }
    for (const [language, implementation] of Object.entries(loaded.entry.implementations) as [SupportedLanguage, (typeof loaded.entry.implementations)[SupportedLanguage] & object][]) {
      if (isNativeImplementation(implementation) || (filters.language !== undefined && filters.language !== language)) {
        continue;
      }
      const runner = readRunner(repositoryRoot, language);
      if (runner === undefined) {
        unrunnable.push(`${loaded.entry.id} ${language}: no runners/${language}.json`);
        continue;
      }
      const testDirectory = path.relative(repositoryRoot, path.join(loaded.directory, language));
      const [command, ...args] = runner.command.map((part) => part.replaceAll("{testDirectory}", testDirectory));
      invocations.push({ entryId: loaded.entry.id, language, command: command as string, args });
    }
  }
  return { invocations, unrunnable };
}
