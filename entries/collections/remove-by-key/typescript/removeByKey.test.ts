import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { removeByKey } from "./removeByKey.ts";

type VectorCase = {
  name: string;
  input: { collection: Record<string, unknown>; keys: unknown };
  expected: unknown;
  skip?: { language: string; reason: string }[];
};

// JSON.parse (not a JSON import) so an own `__proto__` key survives as data.
const vectors = JSON.parse(readFileSync(new URL("../vectors.json", import.meta.url), "utf8")) as { cases: VectorCase[] };

/** Decodes the tagged encoding from docs/CONVENTIONS.md. Only `$iterable` is used by this entry. */
function decodeKeys(encodedKeys: unknown): Iterable<string> {
  if (typeof encodedKeys === "object" && encodedKeys !== null && "$iterable" in encodedKeys) {
    const keys = (encodedKeys as { $iterable: string[] }).$iterable;
    return (function* () {
      yield* keys;
    })();
  }
  return encodedKeys as string[];
}

/** JSON text compares own `__proto__` keys and key order, which `toEqual` handles inconsistently. */
const serialize = (value: unknown): string => JSON.stringify(value);

describe("removeByKey shared vectors", () => {
  const applicableCases = vectors.cases.filter((vectorCase) => !vectorCase.skip?.some((skip) => skip.language === "typescript"));

  it.each(applicableCases.map((vectorCase) => [vectorCase.name, vectorCase] as const))("%s", (_name, vectorCase) => {
    const collectionBefore = serialize(vectorCase.input.collection);

    const result = removeByKey(vectorCase.input.collection, decodeKeys(vectorCase.input.keys));

    expect(serialize(result)).toBe(serialize(vectorCase.expected));
    expect(serialize(vectorCase.input.collection)).toBe(collectionBefore);
  });
});

describe("removeByKey (TypeScript specifics)", () => {
  it("returns a new object even when nothing is removed", () => {
    const collection = { a: 1 };
    expect(removeByKey(collection, [])).not.toBe(collection);
  });

  it("shares surviving values by reference (shallow copy)", () => {
    const nested = { y: 1 };
    const result = removeByKey({ a: nested, b: 2 }, ["b"]);
    expect(result["a"]).toBe(nested);
  });

  it("does not touch Object.prototype when the source has an own __proto__ key", () => {
    const source = JSON.parse('{"__proto__":{"polluted":true},"a":1}') as Record<string, unknown>;
    const result = removeByKey(source, []);
    expect(Object.getPrototypeOf(result)).toBe(Object.prototype);
    expect(Object.hasOwn(result, "__proto__")).toBe(true);
    expect((result as { polluted?: boolean }).polluted).toBeUndefined();
  });

  it("consumes a generator of keys exactly once", () => {
    let pulls = 0;
    const keys = (function* () {
      for (const key of ["a", "b"]) {
        pulls += 1;
        yield key;
      }
    })();
    removeByKey({ a: 1, b: 2, c: 3 }, keys);
    expect(pulls).toBe(2);
  });
});
