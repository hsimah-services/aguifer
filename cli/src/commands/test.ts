import { spawnSync } from "node:child_process";
import { parseArgs } from "node:util";
import { loadEntries } from "../core/loader.ts";
import { resolveRepositoryRoot } from "../core/repository.ts";
import { buildInvocations } from "../core/runners.ts";

export const testUsage = `agua test [id] [--lang <language>]

Runs the tests of one entry (or all) through the runner configured in runners/<language>.json.
Exit 0 when every run passes, 2 if any fails or a runner cannot start (e.g. the toolchain is not installed).`;

export function runTest(argumentList: string[]): number {
  const { values, positionals } = parseArgs({
    args: argumentList,
    allowPositionals: true,
    options: { lang: { type: "string" } },
  });

  const repositoryRoot = resolveRepositoryRoot();
  const { entries } = loadEntries(repositoryRoot);
  const [entryId] = positionals;

  if (entryId !== undefined && !entries.some((loaded) => loaded.entry.id === entryId)) {
    console.error(`No entry "${entryId}". Run \`agua search <query>\` to find ids.`);
    return 1;
  }

  const { invocations, unrunnable } = buildInvocations(repositoryRoot, entries, { entryId, language: values.lang });
  for (const message of unrunnable) {
    console.error(`skipped: ${message}`);
  }
  if (invocations.length === 0) {
    console.error("Nothing to run.");
    return 1;
  }

  const failures: string[] = [];
  for (const invocation of invocations) {
    console.log(`\n== ${invocation.entryId} (${invocation.language}): ${[invocation.command, ...invocation.args].join(" ")}`);
    const result = spawnSync(invocation.command, invocation.args, { cwd: repositoryRoot, stdio: "inherit" });
    if (result.error !== undefined) {
      failures.push(`${invocation.entryId} ${invocation.language}: could not start ${invocation.command} (${result.error.message})`);
    } else if (result.status !== 0) {
      failures.push(`${invocation.entryId} ${invocation.language}: exited with ${result.status}`);
    }
  }

  if (failures.length > 0) {
    console.error(`\n${failures.length} of ${invocations.length} runs failed:\n  ${failures.join("\n  ")}`);
    return 2;
  }
  console.log(`\nAll ${invocations.length} runs passed.`);
  return 0;
}
