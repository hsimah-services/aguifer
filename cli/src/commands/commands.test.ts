import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { runAdd } from "./add.ts";
import { runOutdated } from "./outdated.ts";

let workDirectory: string;
let standardOutput: string[];
let standardError: string[];

beforeEach(() => {
  workDirectory = mkdtempSync(path.join(os.tmpdir(), "agua-test-"));
  standardOutput = [];
  standardError = [];
  vi.spyOn(console, "log").mockImplementation((...parts) => void standardOutput.push(parts.join(" ")));
  vi.spyOn(console, "error").mockImplementation((...parts) => void standardError.push(parts.join(" ")));
});

afterEach(() => {
  vi.restoreAllMocks();
  rmSync(workDirectory, { recursive: true, force: true });
});

describe("agua add", () => {
  it("writes the implementation, tag included, creating parent directories", () => {
    const target = path.join(workDirectory, "src/utils/removeByKey.ts");

    expect(runAdd(["collections/remove-by-key", "--lang", "typescript", "--to", target])).toBe(0);

    expect(readFileSync(target, "utf8")).toContain("@snippet collections/remove-by-key@1.0.0");
  });

  it("keeps the original file name when the target is a directory", () => {
    const targetDirectory = path.join(workDirectory, "lib") + path.sep;

    expect(runAdd(["collections/remove-by-key", "--lang", "php", "--to", targetDirectory])).toBe(0);

    expect(readFileSync(path.join(workDirectory, "lib/RemoveByKey.php"), "utf8")).toContain("@snippet collections/remove-by-key@1.0.0");
  });

  it("refuses to overwrite without --force, and overwrites with it", () => {
    const target = path.join(workDirectory, "removeByKey.ts");
    writeFileSync(target, "mine");

    expect(runAdd(["collections/remove-by-key", "--lang", "typescript", "--to", target])).toBe(1);
    expect(readFileSync(target, "utf8")).toBe("mine");

    expect(runAdd(["collections/remove-by-key", "--lang", "typescript", "--to", target, "--force"])).toBe(0);
    expect(readFileSync(target, "utf8")).toContain("@snippet");
  });

  it("fails clearly for unknown entries and missing languages", () => {
    const target = path.join(workDirectory, "x");

    expect(runAdd(["nope/nothing", "--lang", "typescript", "--to", target])).toBe(1);
    expect(runAdd(["react/use-boolean", "--lang", "php", "--to", target])).toBe(1);
    expect(standardError.join("\n")).toContain("Available: typescript");
  });

  it("prints usage when arguments are missing", () => {
    expect(runAdd(["collections/remove-by-key"])).toBe(1);
  });
});

describe("agua outdated", () => {
  function writeProjectFile(relativePath: string, contents: string): void {
    const absolutePath = path.join(workDirectory, relativePath);
    mkdirSync(path.dirname(absolutePath), { recursive: true });
    writeFileSync(absolutePath, contents);
  }

  it("passes when every copy is current", () => {
    runAdd(["collections/remove-by-key", "--lang", "typescript", "--to", path.join(workDirectory, "src/removeByKey.ts")]);

    expect(runOutdated([workDirectory])).toBe(0);
    expect(standardOutput.join("\n")).toContain("1 tagged copy, 0 needing attention");
  });

  it("flags outdated, ahead, unknown-entry and unknown-language copies", () => {
    writeProjectFile("old.ts", "/** @snippet collections/remove-by-key@0.9.0 */");
    writeProjectFile("new.ts", "/** @snippet collections/remove-by-key@2.0.0 */");
    writeProjectFile("gone.ts", "/** @snippet collections/vanished@1.0.0 */");
    writeProjectFile("mystery.rb", "# @snippet collections/remove-by-key@1.0.0");

    expect(runOutdated([workDirectory, "--json"])).toBe(2);

    const reports = JSON.parse(standardOutput.join("\n")) as { file: string; status: string }[];
    const statusByFile = Object.fromEntries(reports.map((report) => [report.file, report.status]));
    expect(statusByFile).toEqual({
      "old.ts": "outdated",
      "new.ts": "ahead",
      "gone.ts": "unknown-entry",
      "mystery.rb": "unknown-language",
    });
  });

  it("picks the language from the file extension", () => {
    writeProjectFile("RemoveByKey.php", "// @snippet collections/remove-by-key@0.1.0");

    runOutdated([workDirectory, "--json"]);

    const [report] = JSON.parse(standardOutput.join("\n")) as { language: string; currentVersion: string }[];
    expect(report).toMatchObject({ language: "php", currentVersion: "1.0.0" });
  });

  it("skips node_modules and binary files, and lists current copies only with --all", () => {
    writeProjectFile("node_modules/pkg/index.ts", "// @snippet collections/remove-by-key@0.1.0");
    writeFileSync(path.join(workDirectory, "blob.bin"), Buffer.from([0, 1, 2, 0x40]));
    writeProjectFile("ok.ts", "// @snippet collections/remove-by-key@1.0.0");

    expect(runOutdated([workDirectory])).toBe(0);
    expect(standardOutput.join("\n")).not.toContain("ok.ts");

    standardOutput.length = 0;
    runOutdated([workDirectory, "--all"]);
    expect(standardOutput.join("\n")).toContain("ok.ts:1");
  });

  it("rejects a path that is not a directory", () => {
    expect(runOutdated([path.join(workDirectory, "missing")])).toBe(1);
  });
});
