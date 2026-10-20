---
id: collections/remove-by-key
version: 1.0.0
summary: Return a new keyed collection without the given keys, without mutating the input.
useWhen:
  - omit keys from a map
  - remove entries immutably
  - filter an object by key
  - drop properties from an object or associative array
notFor:
  - deep or nested key removal
  - removing array elements by index
  - removing by predicate or by value
aliases: [omit, without-keys, omit-keys, except]
parameters: [collection, keys]
requires:
  php: ">=8.1"
portableTo: [typescript, php, hack, csharp]
implementations:
  typescript:
    version: 1.0.0
    file: typescript/removeByKey.ts
    test: typescript/removeByKey.test.ts
    conformsTo: 1.0.0
  php:
    version: 1.0.0
    file: php/RemoveByKey.php
    test: php/RemoveByKeyTest.php
    conformsTo: 1.0.0
changelog:
  1.0.0: Initial version. Accepts any iterable of keys.
---

# remove-by-key

Returns a copy of a keyed collection (TypeScript object, PHP associative array) with some keys removed. The input
is never touched; the result is a shallow copy, so surviving values are shared with the input.

## Gotchas this entry exists to get right

- **No mutation.** `delete record[key]` on the original is the classic mistake.
- **Any iterable of keys**, including `Set` and generators, consumed exactly once.
- **Absent and duplicate keys** are fine: nothing throws.
- **TypeScript:** an own key named `__proto__` (it appears after `JSON.parse`) stays an ordinary entry. Assigning
  `result[key] = value` in a loop would silently rewrite the prototype instead.
- **PHP:** `"1"` and `1` are the same array key; removal follows PHP's normal key coercion, and key order is preserved.

## Other languages

- **C#:** `Dictionary<TKey,TValue>.Remove` mutates; for an immutable result use LINQ (not yet ported here).
- **Hack:** not yet ported.

Shared behaviour is specified in `vectors.json`; every language's tests load it.
