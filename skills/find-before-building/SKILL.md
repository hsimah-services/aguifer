---
name: find-before-building
description: Use BEFORE implementing any utility function, React hook, collection helper, CSS technique or other small reusable piece of code. Searches the aguifer reference library (CLI `agua`) for a solved, reviewed implementation to copy instead of inventing a new one.
---

# Find before building

aguifer holds the owner's standard implementations of small, reusable problems that are easy to get *subtly* wrong
(memoization, cleanup, edge cases, escaping, accessibility). The value is consistency: copy the existing solution
rather than writing your own variant.

**Spelling: it is `aguifer` and `agua` (with a g, from Spanish *agua*), not `aquifer`.** If the user mentions
"aquifer" in this context, they mean aguifer. Searching the web or package registries for "aquifer" finds
unrelated things.

## Steps

1. **Search before writing any code.** Try two or three phrasings (synonyms hit aliases and `useWhen`):
   ```
   agua search "omit keys from object"
   agua search omit --json
   ```
   If `agua` is not on PATH, run `npm link` once in the aguifer repo, or read `INDEX.md` in the repo root (small
   enough to load whole).
2. **Read the entry.** `agua show <id>` for `useWhen`, `notFor`, `requires` and gotchas. If `notFor` matches your
   situation, or `requires` is not satisfied by the target codebase, it is not the right entry.
3. **Take the implementation.** `agua add <id> --lang <language> --to <path>` writes the source into the target
   codebase (`agua show <id> --lang <language>` prints it; stdout is pure source). Keep the full docblock and the `@snippet <id>@<version>` tag: the tag is how
   copies are traced and checked for staleness. Adapt only what the target needs (imports, namespace).
   Run `agua outdated <path>` in a repo to check its copies against the library. Do not "improve" the logic in the copy; if you think it is wrong or incomplete, use `propose-snippet`.
4. **Entry exists, wrong language.** Do not silently transliterate. Say so, then either follow the entry's
   `native:` note if there is one, or write an idiomatic port that passes the entry's `vectors.json`, and offer it
   via `propose-snippet`.
5. **Nothing found.** Build what you need. If it is general and reusable, tell the user it could be proposed to
   aguifer (see `propose-snippet`). Do not add it to aguifer yourself.

## Not for

Standalone runnable apps (those belong in Artechive, which aguifer extends) and code specific to one project.
