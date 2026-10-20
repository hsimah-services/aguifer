/**
 * Returns a new record holding every entry of `record` whose key is not in `keysToRemove`.
 *
 * Behaviour:
 * - Never mutates `record` or consumes anything but `keysToRemove`. The result is a new object.
 * - Shallow: surviving values are the same references as in `record`.
 * - Keys in `keysToRemove` that `record` does not contain are ignored; duplicates are harmless.
 * - `keysToRemove` may be any iterable (array, Set, generator) and is iterated exactly once.
 * - Only own enumerable string keys are copied. The result is built with `Object.fromEntries`, so an own key named
 *   `__proto__` (as produced by `JSON.parse`) stays an ordinary entry instead of rewriting the result's prototype.
 *
 * @param record The source record. Not modified.
 * @param keysToRemove Keys to leave out of the result.
 * @returns A new plain object containing the remaining entries, in the source's key order.
 *
 * @example
 * removeByKey({ a: 1, b: 2, c: 3 }, ["b"]); // { a: 1, c: 3 }
 * removeByKey({ a: 1, b: 2, c: 3 }, new Set(["a", "c"])); // { b: 2 }
 *
 * @snippet collections/remove-by-key@1.0.0
 */
export function removeByKey<TValue>(
  record: Readonly<Record<string, TValue>>,
  keysToRemove: Iterable<string>,
): Record<string, TValue> {
  const keySetToRemove = new Set(keysToRemove);
  const remainingEntries = Object.entries(record).filter(([key]) => !keySetToRemove.has(key));
  return Object.fromEntries(remainingEntries);
}
