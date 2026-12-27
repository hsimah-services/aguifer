import { testResultsSchema, type TestResults } from "../../cli/src/schema/test-results.ts";

export type RecordedTestRun = { kind: "missing" } | { kind: "unreadable"; reason: string } | { kind: "recorded"; testResults: TestResults };

/** Loads the results written beside the page by `npm run extension:build`. Other builds have none, which is normal. */
export async function loadRecordedTestRun(): Promise<RecordedTestRun> {
  let response: Response;
  try {
    response = await fetch("./test-results.json");
  } catch (error) {
    return { kind: "unreadable", reason: error instanceof Error ? error.message : String(error) };
  }
  // Vite's dev server answers unknown paths with index.html and status 200.
  const isJson = response.headers.get("content-type")?.includes("json") ?? false;
  if (response.status === 404 || (response.ok && !isJson)) {
    return { kind: "missing" };
  }
  if (!response.ok) {
    return { kind: "unreadable", reason: `the server answered ${response.status}` };
  }
  try {
    return { kind: "recorded", testResults: testResultsSchema.parse(await response.json()) };
  } catch {
    return { kind: "unreadable", reason: "test-results.json does not have the expected shape" };
  }
}
