import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { runPropose } from "./propose.ts";
import { runPorts } from "./ports.ts";
import { loadEntries } from "../core/loader.ts";
import { hasErrors } from "../core/problem.ts";
import { listPorts } from "../core/ports.ts";
import { buildInvocations } from "../core/runners.ts";
import { toCamelCase, toPascalCase } from "../core/scaffold.ts";
import { validateEntries } from "../core/validate.ts";

const realRepositoryRoot = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../../..");
const gitIsAvailable = spawnSync("git", ["--version"]).status === 0;

let temporaryRepository: string;
let standardError: string[];

beforeEach(() => {
  temporaryRepository = mkdtempSync(path.join(os.tmpdir(), "agua-propose-"));
  mkdirSync(path.join(temporaryRepository, "entries"));
  process.env["AGUA_REPOSITORY"] = temporaryRepository;
  standardError = [];
  vi.spyOn(console, "log").mockImplementation(() => undefined);
  vi.spyOn(console, "error").mockImplementation((...parts) => void standardError.push(parts.join(" ")));
});

afterEach(() => {
  delete process.env["AGUA_REPOSITORY"];
  vi.restoreAllMocks();
  rmSync(temporaryRepository, { recursive: true, force: true });
});

describe("agua propose", () => {
  it("scaffolds an entry whose placeholders agua build rejects", () => {
    expect(runPropose(["strings/escape-html", "--lang", "typescript"])).toBe(0);

    const entryDirectory = path.join(temporaryRepository, "entries/strings/escape-html");
    for (const file of ["README.md", "vectors.json", "typescript/escapeHtml.ts", "typescript/escapeHtml.test.ts"]) {
      expect(existsSync(path.join(entryDirectory, file)), file).toBe(true);
    }
    expect(readFileSync(path.join(entryDirectory, "typescript/escapeHtml.ts"), "utf8")).toContain("@snippet strings/escape-html@1.0.0");

    const { entries, problems } = loadEntries(temporaryRepository);
    expect(problems).toEqual([]);
    const validationProblems = validateEntries(entries);
    expect(hasErrors(validationProblems)).toBe(true);
    expect(validationProblems.map((problem) => problem.message).join("\n")).toContain("TODO");
  });

  it("scaffolds PHP with a PascalCase class and no vectors when not portable", () => {
    expect(runPropose(["strings/escape-html", "--lang", "php", "--not-portable"])).toBe(0);

    const entryDirectory = path.join(temporaryRepository, "entries/strings/escape-html");
    expect(existsSync(path.join(entryDirectory, "php/EscapeHtml.php"))).toBe(true);
    expect(existsSync(path.join(entryDirectory, "vectors.json"))).toBe(false);
  });

  it("refuses an existing id and invalid arguments", () => {
    expect(runPropose(["strings/escape-html"])).toBe(0);
    expect(runPropose(["strings/escape-html"])).toBe(1);
    expect(runPropose(["NotAnId"])).toBe(1);
    expect(runPropose(["strings/x", "--lang", "cobol"])).toBe(1);
  });

  it.skipIf(!gitIsAvailable)("refuses to run on the default branch unless told to", () => {
    execFileSync("git", ["init", "-q", "-b", "main"], { cwd: temporaryRepository });

    expect(runPropose(["strings/escape-html"])).toBe(1);
    expect(standardError.join("\n")).toContain("git switch -c propose/strings-escape-html");

    execFileSync("git", ["switch", "-q", "-c", "propose/strings-escape-html"], { cwd: temporaryRepository });
    expect(runPropose(["strings/escape-html"])).toBe(0);
  });

  it("blocks near-duplicates of existing entries until confirmed distinct", () => {
    process.env["AGUA_REPOSITORY"] = realRepositoryRoot;
    const realEntriesBefore = loadEntries(realRepositoryRoot).entries.length;

    // The real repo is on main during development, so opt in to the branch guard only for this check.
    expect(runPropose(["collections/omit-keys", "--allow-default-branch"])).toBe(1);
    expect(standardError.join("\n")).toContain("collections/remove-by-key");
    expect(loadEntries(realRepositoryRoot).entries.length).toBe(realEntriesBefore);
  });
});

describe("naming", () => {
  it("converts kebab-case slugs", () => {
    expect(toCamelCase("use-boolean")).toBe("useBoolean");
    expect(toPascalCase("remove-by-key")).toBe("RemoveByKey");
  });
});

describe("agua ports", () => {
  const { entries } = loadEntries(realRepositoryRoot);

  it("reports missing ports for portable entries and nothing for portable: false", () => {
    const reports = listPorts(entries);

    expect(reports.filter((report) => report.status === "missing").map((report) => `${report.id} ${report.language}`).sort()).toEqual([
      "collections/remove-by-key csharp",
      "collections/remove-by-key hack",
    ]);
    expect(reports.some((report) => report.id === "react/use-boolean")).toBe(false);
    expect(reports.filter((report) => report.status === "current").length).toBe(2);
  });

  it("rejects an unknown status filter", () => {
    expect(runPorts(["--status", "bogus"])).toBe(1);
  });
});

describe("agua test runner expansion", () => {
  const { entries } = loadEntries(realRepositoryRoot);

  it("expands {testDirectory} per written implementation and honours filters", () => {
    const { invocations } = buildInvocations(realRepositoryRoot, entries, { entryId: "collections/remove-by-key" });

    expect(invocations.map((invocation) => [invocation.language, invocation.command, invocation.args.at(-1)])).toEqual([
      ["typescript", "npx", "entries/collections/remove-by-key/typescript"],
      ["php", "vendor/bin/phpunit", "entries/collections/remove-by-key/php"],
    ]);
    expect(buildInvocations(realRepositoryRoot, entries, { language: "php" }).invocations).toHaveLength(1);
  });
});
