import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { splitFrontmatter } from "./frontmatter.ts";
import { renderGeneratedFiles } from "./generated.ts";
import { loadEntries } from "./loader.ts";
import { hasErrors } from "./problem.ts";
import { searchEntries, stemToken, tokenizeToStems } from "./search.ts";
import { validateEntries } from "./validate.ts";
import { compareSemanticVersions } from "./version.ts";
import { entrySchema } from "../schema/entry.ts";
import { vectorsFileSchema } from "../schema/vectors.ts";

const repositoryRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");

const validEntry = {
  id: "collections/example",
  version: "1.0.0",
  summary: "An example.",
  useWhen: ["demonstrating"],
  portable: false,
  implementations: { typescript: { version: "1.0.0", file: "typescript/a.ts", test: "typescript/a.test.ts", conformsTo: "1.0.0" } },
  changelog: { "1.0.0": "Initial." },
};

describe("entry schema", () => {
  it("accepts a minimal valid entry and fills defaults", () => {
    const parsed = entrySchema.parse(validEntry);
    expect(parsed.aliases).toEqual([]);
    expect(parsed.requires).toEqual({});
  });

  it("requires exactly one of portableTo or portable: false", () => {
    expect(entrySchema.safeParse({ ...validEntry, portable: undefined }).success).toBe(false);
    expect(entrySchema.safeParse({ ...validEntry, portableTo: ["typescript"] }).success).toBe(false);
    expect(entrySchema.safeParse({ ...validEntry, portable: undefined, portableTo: ["typescript"] }).success).toBe(true);
  });

  it("rejects unknown keys, bad ids and bad versions", () => {
    expect(entrySchema.safeParse({ ...validEntry, surprise: true }).success).toBe(false);
    expect(entrySchema.safeParse({ ...validEntry, id: "NoCategory" }).success).toBe(false);
    expect(entrySchema.safeParse({ ...validEntry, version: "1.0" }).success).toBe(false);
  });

  it("accepts a native implementation", () => {
    const parsed = entrySchema.safeParse({ ...validEntry, implementations: { csharp: { native: "Use LINQ" } } });
    expect(parsed.success).toBe(true);
  });
});

describe("vectors schema", () => {
  const validCase = { name: "a", input: { x: 1 }, expected: 2 };

  it("requires exactly one of expected or expectedError", () => {
    const wrap = (vectorCase: object) => ({ schemaVersion: 1, entry: "a/b", version: "1.0.0", cases: [vectorCase] });
    expect(vectorsFileSchema.safeParse(wrap(validCase)).success).toBe(true);
    expect(vectorsFileSchema.safeParse(wrap({ ...validCase, expected: undefined })).success).toBe(false);
    expect(vectorsFileSchema.safeParse(wrap({ ...validCase, expectedError: "TypeError" })).success).toBe(false);
  });

  it("rejects duplicate case names", () => {
    const duplicated = { schemaVersion: 1, entry: "a/b", version: "1.0.0", cases: [validCase, validCase] };
    expect(vectorsFileSchema.safeParse(duplicated).success).toBe(false);
  });
});

describe("helpers", () => {
  it("splits frontmatter from the body", () => {
    expect(splitFrontmatter("---\nid: x\n---\n# Title\n")).toEqual({ frontmatterYaml: "id: x", body: "# Title\n" });
    expect(splitFrontmatter("# no frontmatter")).toBeUndefined();
  });

  it("compares semantic versions numerically", () => {
    expect(compareSemanticVersions("1.10.0", "1.9.0")).toBeGreaterThan(0);
    expect(compareSemanticVersions("1.0.0", "1.0.0")).toBe(0);
  });

  it("stems inflections to a common form", () => {
    expect(new Set(["remove", "removes", "removing", "removed"].map(stemToken)).size).toBe(1);
  });
});

describe("tokenizeToStems", () => {
  it("splits camelCase, PascalCase and acronyms into words", () => {
    expect(tokenizeToStems("useBoolean")).toEqual(tokenizeToStems("use boolean"));
    expect(tokenizeToStems("RemoveByKey")).toEqual(tokenizeToStems("remove by key"));
    expect(tokenizeToStems("parseJSONText")).toEqual(tokenizeToStems("parse json text"));
  });
});

describe("the real repository", () => {
  const { entries, problems: loadProblems } = loadEntries(repositoryRoot);

  it("loads and validates every entry without errors", () => {
    expect(loadProblems).toEqual([]);
    expect(hasErrors(validateEntries(entries))).toBe(false);
    expect(entries.map((loaded) => loaded.entry.id)).toEqual(["collections/remove-by-key", "react/use-boolean"]);
  });

  it("finds remove-by-key by alias, useWhen and inflected phrasing", () => {
    for (const query of ["omit", "omit keys from a map", "removing entries immutably"]) {
      expect(searchEntries(entries, query)[0]?.id, query).toBe("collections/remove-by-key");
    }
  });

  it("finds use-boolean for the useToggle near-duplicate", () => {
    expect(searchEntries(entries, "useToggle")[0]?.id).toBe("react/use-boolean");
  });

  it("finds entries by function name", () => {
    expect(searchEntries(entries, "removeByKey")[0]?.id).toBe("collections/remove-by-key");
    expect(searchEntries(entries, "useBoolean")[0]?.id).toBe("react/use-boolean");
  });

  it("returns nothing for unrelated queries", () => {
    expect(searchEntries(entries, "kubernetes ingress")).toEqual([]);
  });

  it("keeps committed generated files in sync", async () => {
    const { readFileSync } = await import("node:fs");
    for (const { relativePath, contents } of renderGeneratedFiles(entries)) {
      expect(readFileSync(path.join(repositoryRoot, relativePath), "utf8"), relativePath).toBe(contents);
    }
  });
});
