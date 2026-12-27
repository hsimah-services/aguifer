import path from "node:path";
import { describe, expect, it } from "vitest";
import { loadEntries } from "./loader.ts";
import { resolveRepositoryRoot } from "./repository.ts";
import { normalizeVitestReport } from "./test-results.ts";
import { extensionManifestSchema } from "../schema/extension-manifest.ts";
import { testResultsSchema } from "../schema/test-results.ts";

const repositoryRoot = resolveRepositoryRoot();
const { entries } = loadEntries(repositoryRoot);

function testFile(relativePath: string, caseStatuses: string[], status = "passed") {
  return {
    name: path.join(repositoryRoot, relativePath),
    status,
    assertionResults: caseStatuses.map((caseStatus, index) => ({ title: `case ${index + 1}`, status: caseStatus, duration: 1 })),
  };
}

const removeByKeyTest = "entries/collections/remove-by-key/typescript/removeByKey.test.ts";

describe("normalizeVitestReport", () => {
  it("keeps only files under entries/ and counts their cases", () => {
    const report = { testResults: [testFile("cli/src/core/cli.test.ts", ["passed"]), testFile(removeByKeyTest, ["passed", "passed", "pending", "todo"])] };

    const results = normalizeVitestReport(report, repositoryRoot, entries);

    expect(results).toMatchObject([
      { entryId: "collections/remove-by-key", language: "typescript", implementationVersion: "1.0.0", status: "passed", passed: 2, failed: 0, skipped: 2 },
    ]);
    expect(results[0]?.cases[2]).toEqual({ name: "case 3", status: "skipped" });
    expect(testResultsSchema.safeParse({ schemaVersion: 1, commit: "a".repeat(40), generatedAt: "2026-12-26T00:00:00Z", results }).success).toBe(true);
  });

  it("merges several test files of one implementation", () => {
    const report = { testResults: [testFile(removeByKeyTest, ["passed"]), testFile("entries/collections/remove-by-key/typescript/more.test.ts", ["failed"], "failed")] };

    expect(normalizeVitestReport(report, repositoryRoot, entries)).toMatchObject([{ status: "failed", passed: 1, failed: 1 }]);
  });

  it("reports a file that crashed before any test ran as failed", () => {
    expect(normalizeVitestReport({ testResults: [testFile(removeByKeyTest, [], "failed")] }, repositoryRoot, entries)).toMatchObject([{ status: "failed", failed: 0 }]);
  });

  it("refuses a test file that matches no entry", () => {
    const report = { testResults: [testFile("entries/collections/unknown/typescript/a.test.ts", ["passed"])] };
    expect(() => normalizeVitestReport(report, repositoryRoot, entries)).toThrow(/does not belong/);
  });
});

describe("extension manifest schema", () => {
  const manifest = { manifestVersion: 1, name: "aguifer", version: "0.1.0", title: "Aguifer", description: "Snippets.", defaultMount: "/agua" };

  it("accepts the contract's shape, with or without a source", () => {
    expect(extensionManifestSchema.safeParse(manifest).success).toBe(true);
    expect(extensionManifestSchema.safeParse({ ...manifest, source: { repository: "https://example.com", commit: "abc" } }).success).toBe(true);
  });

  it("rejects unknown fields and mounts that are not one kebab-case segment", () => {
    expect(extensionManifestSchema.safeParse({ ...manifest, surprise: true }).success).toBe(false);
    for (const defaultMount of ["agua", "/", "/agua/", "/a/b", "/Agua"]) {
      expect(extensionManifestSchema.safeParse({ ...manifest, defaultMount }).success, defaultMount).toBe(false);
    }
  });
});
