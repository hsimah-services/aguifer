import { describe, expect, it } from "vitest";
import { removeByKey } from "../../entries/collections/remove-by-key/typescript/removeByKey.ts";
import { decodeTaggedValue, runVectorCase, runVectorCases } from "./spec.ts";
import { vectorsFileSchema, type VectorCase } from "../../cli/src/schema/vectors.ts";
import { readFileSync } from "node:fs";

// Parsed through the schema, like the UI data, so defaults (tags, skip) are applied.
const vectors = vectorsFileSchema.parse(JSON.parse(readFileSync(new URL("../../entries/collections/remove-by-key/vectors.json", import.meta.url), "utf8")));
const parameters = ["collection", "keys"];

describe("spec runner", () => {
  it("passes every shared vector against the real removeByKey", () => {
    const outcomes = runVectorCases(removeByKey as (...args: unknown[]) => unknown, parameters, vectors.cases, "typescript");

    expect(outcomes.filter((outcome) => outcome.status !== "pass")).toEqual([]);
    expect(outcomes).toHaveLength(vectors.cases.length);
  });

  it("fails a naive implementation on the __proto__ vector", () => {
    const naive = (record: Record<string, unknown>, keys: Iterable<string>) => {
      const result: Record<string, unknown> = {};
      const removed = new Set(keys);
      for (const [key, value] of Object.entries(record)) if (!removed.has(key)) result[key] = value;
      return result;
    };

    const outcomes = runVectorCases(naive as (...args: unknown[]) => unknown, parameters, vectors.cases, "typescript");

    expect(outcomes.filter((outcome) => outcome.status === "fail").map((outcome) => outcome.name)).toContain("keeps an own __proto__ key as an ordinary entry");
  });

  it("detects mutation of an input", () => {
    const mutating = (record: Record<string, unknown>, keys: Iterable<string>) => {
      for (const key of keys) delete record[key];
      return record;
    };
    const [firstCase] = vectors.cases as [VectorCase];

    const outcome = runVectorCase(mutating as (...args: unknown[]) => unknown, parameters, firstCase, "typescript");

    expect(outcome).toMatchObject({ status: "fail", detail: expect.stringContaining('mutated its input "collection"') });
  });

  it("reports thrown errors, expected errors and skips", () => {
    const base = { name: "n", tags: [], skip: [], input: { value: 1 } };
    const thrower = () => {
      throw new TypeError("boom");
    };

    expect(runVectorCase(thrower, ["value"], { ...base, expected: 1 }, "typescript")).toMatchObject({ status: "error", detail: "boom" });
    expect(runVectorCase(thrower, ["value"], { ...base, expectedError: "TypeError" }, "typescript").status).toBe("pass");
    expect(runVectorCase(() => 1, ["value"], { ...base, expectedError: "TypeError" }, "typescript").status).toBe("fail");
    expect(runVectorCase(() => 1, ["value"], { ...base, expected: 1, skip: [{ language: "typescript", reason: "n/a" }] }, "typescript")).toMatchObject({ status: "skipped", detail: "n/a" });
  });

  it("decodes $iterable into a single-pass generator", () => {
    const decoded = decodeTaggedValue({ $iterable: [1, 2] }) as Iterable<number>;
    expect([...decoded]).toEqual([1, 2]);
    expect([...decoded]).toEqual([]);
    expect(decodeTaggedValue([1])).toEqual([1]);
  });
});
