import path from "node:path";
import { z } from "zod";
import type { LoadedEntry } from "./loader.ts";
import { entriesDirectoryOf } from "./repository.ts";
import { isNativeImplementation, supportedLanguages, type SupportedLanguage } from "../schema/entry.ts";
import type { ImplementationTestResult, TestCaseStatus } from "../schema/test-results.ts";

/** The parts of vitest's `--reporter=json` output used here; it has many more fields. */
const vitestReportSchema = z.object({
  testResults: z.array(
    z.object({
      name: z.string(),
      status: z.string(),
      assertionResults: z.array(z.object({ title: z.string(), status: z.string() })),
    }),
  ),
});

type TestFileResult = z.infer<typeof vitestReportSchema>["testResults"][number];

function toTestCaseStatus(vitestStatus: string): TestCaseStatus {
  return vitestStatus === "passed" || vitestStatus === "failed" ? vitestStatus : "skipped";
}

function locateImplementation(relativeTestPath: string, loadedEntries: readonly LoadedEntry[]) {
  const [category, slug, languageFolder] = relativeTestPath.split(path.sep);
  const entry = loadedEntries.find((loaded) => loaded.entry.id === `${category}/${slug}`)?.entry;
  const language = supportedLanguages.find((candidate) => candidate === languageFolder);
  const implementation = language === undefined ? undefined : entry?.implementations[language];
  if (entry === undefined || language === undefined || implementation === undefined || isNativeImplementation(implementation)) {
    throw new Error(`entries/${relativeTestPath} does not belong to a written implementation of any entry`);
  }
  return { entryId: entry.id, language, implementationVersion: implementation.version };
}

function summarize(
  implementation: { entryId: string; language: SupportedLanguage; implementationVersion: string },
  testFiles: readonly TestFileResult[],
): ImplementationTestResult {
  const cases = testFiles.flatMap((testFile) => testFile.assertionResults.map(({ title, status }) => ({ name: title, status: toTestCaseStatus(status) })));
  const countOf = (status: TestCaseStatus) => cases.filter((testCase) => testCase.status === status).length;
  // A file that crashes while loading is failed without any failed case.
  const hasFailure = countOf("failed") > 0 || testFiles.some((testFile) => testFile.status === "failed");
  return {
    ...implementation,
    status: hasFailure ? "failed" : "passed",
    passed: countOf("passed"),
    failed: countOf("failed"),
    skipped: countOf("skipped"),
    cases,
  };
}

/** Turns a vitest JSON report into one result per entry and language, ignoring test files outside `entries/`. */
export function normalizeVitestReport(vitestReport: unknown, repositoryRoot: string, loadedEntries: readonly LoadedEntry[]): ImplementationTestResult[] {
  const entriesDirectory = entriesDirectoryOf(repositoryRoot);
  const groups = new Map<string, { implementation: ReturnType<typeof locateImplementation>; testFiles: TestFileResult[] }>();

  for (const testFile of vitestReportSchema.parse(vitestReport).testResults) {
    const relativeTestPath = path.relative(entriesDirectory, testFile.name);
    if (relativeTestPath.startsWith("..") || path.isAbsolute(relativeTestPath)) {
      continue;
    }
    const implementation = locateImplementation(relativeTestPath, loadedEntries);
    const groupKey = `${implementation.entryId} ${implementation.language}`;
    const group = groups.get(groupKey) ?? { implementation, testFiles: [] };
    group.testFiles.push(testFile);
    groups.set(groupKey, group);
  }

  return [...groups.values()]
    .map(({ implementation, testFiles }) => summarize(implementation, testFiles))
    .sort((left, right) => left.entryId.localeCompare(right.entryId) || left.language.localeCompare(right.language));
}
