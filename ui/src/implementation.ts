import { toCamelCase } from "../../cli/src/core/scaffold.ts";
import { isNativeImplementation, type Entry, type WrittenImplementation } from "../../cli/src/schema/entry.ts";

export type TypescriptImplementation = WrittenImplementation & { entrypoint: string };

/** The entry's TypeScript implementation with its entrypoint resolved, or undefined if it has none of its own. */
export function findTypescriptImplementation(entry: Entry): TypescriptImplementation | undefined {
  const implementation = entry.implementations.typescript;
  if (implementation === undefined || isNativeImplementation(implementation)) {
    return undefined;
  }
  return { ...implementation, entrypoint: implementation.entrypoint ?? toCamelCase(entry.id.split("/")[1] ?? "") };
}
