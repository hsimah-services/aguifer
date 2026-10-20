import type { VectorCase } from "../../cli/src/schema/vectors.ts";

export type CaseStatus = "pass" | "fail" | "error" | "skipped";

export type CaseOutcome = {
  name: string;
  tags: string[];
  status: CaseStatus;
  /** Why a case failed, errored or was skipped. */
  detail?: string;
};

type Callable = (...args: unknown[]) => unknown;

/** JSON text compares own `__proto__` keys and key order, which deep-equality helpers handle inconsistently. */
const serialize = (value: unknown): string => JSON.stringify(value);

/** Decodes the tagged encoding from docs/CONVENTIONS.md. Mirrors the per-language test adapters. */
export function decodeTaggedValue(value: unknown): unknown {
  if (typeof value === "object" && value !== null && "$iterable" in value) {
    const items = (value as { $iterable: unknown[] }).$iterable;
    return (function* () {
      yield* items;
    })();
  }
  return value;
}

export function runVectorCase(callable: Callable, parameters: readonly string[], vectorCase: VectorCase, language: string): CaseOutcome {
  const base = { name: vectorCase.name, tags: vectorCase.tags };

  const skip = vectorCase.skip.find((candidate) => candidate.language === language);
  if (skip !== undefined) {
    return { ...base, status: "skipped", detail: skip.reason };
  }

  const rawArguments = parameters.map((parameter) => vectorCase.input[parameter]);
  const argumentsBefore = rawArguments.map(serialize);

  let result: unknown;
  let thrown: unknown;
  let didThrow = false;
  try {
    result = callable(...rawArguments.map(decodeTaggedValue));
  } catch (error) {
    didThrow = true;
    thrown = error;
  }

  if (vectorCase.expectedError !== undefined) {
    if (!didThrow) {
      return { ...base, status: "fail", detail: `expected ${vectorCase.expectedError} to be thrown, but it returned` };
    }
    const errorName = thrown instanceof Error ? thrown.name : String(thrown);
    const constructorName = (thrown as { constructor?: { name?: string } } | null)?.constructor?.name;
    return errorName === vectorCase.expectedError || constructorName === vectorCase.expectedError
      ? { ...base, status: "pass" }
      : { ...base, status: "fail", detail: `expected ${vectorCase.expectedError}, got ${errorName}` };
  }
  if (didThrow) {
    return { ...base, status: "error", detail: thrown instanceof Error ? thrown.message : String(thrown) };
  }

  const mutatedParameter = parameters.find((_, index) => serialize(rawArguments[index]) !== argumentsBefore[index]);
  if (mutatedParameter !== undefined) {
    return { ...base, status: "fail", detail: `mutated its input "${mutatedParameter}"` };
  }
  if (serialize(result) !== serialize(vectorCase.expected)) {
    return { ...base, status: "fail", detail: `expected ${serialize(vectorCase.expected)}, got ${serialize(result)}` };
  }
  return { ...base, status: "pass" };
}

export function runVectorCases(callable: Callable, parameters: readonly string[], vectorCases: readonly VectorCase[], language: string): CaseOutcome[] {
  return vectorCases.map((vectorCase) => runVectorCase(callable, parameters, vectorCase, language));
}
