import { z } from "zod";
import { semanticVersionPattern, supportedLanguages } from "./entry.ts";

const nonNegativeCount = z.number().int().nonnegative();
const testCaseStatusSchema = z.enum(["passed", "failed", "skipped"]);

/** The recorded test run of one language implementation of one entry. */
export const implementationTestResultSchema = z.strictObject({
  entryId: z.string().min(1),
  language: z.enum(supportedLanguages),
  implementationVersion: z.string().regex(semanticVersionPattern, "must be MAJOR.MINOR.PATCH"),
  status: z.enum(["passed", "failed"]),
  passed: nonNegativeCount,
  failed: nonNegativeCount,
  skipped: nonNegativeCount,
  cases: z.array(z.strictObject({ name: z.string(), status: testCaseStatusSchema })),
});

/** `test-results.json` in the extension folder: what passed, and at which commit. */
export const testResultsSchema = z.strictObject({
  schemaVersion: z.literal(1),
  commit: z.string().regex(/^[0-9a-f]{40}$/, "must be a full commit hash"),
  generatedAt: z.iso.datetime(),
  results: z.array(implementationTestResultSchema),
});

export type TestCaseStatus = z.infer<typeof testCaseStatusSchema>;
export type ImplementationTestResult = z.infer<typeof implementationTestResultSchema>;
export type TestResults = z.infer<typeof testResultsSchema>;
