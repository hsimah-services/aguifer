# Porting entries to other languages

For the periodic porting sweep (a local LLM agent). The agent itself is out of scope; this is the contract it works to.

## What to port

An entry with `portableTo` listing a language that has no `implementations.<language>` key is *missing*; a written
implementation whose `conformsTo` is below the entry `version` is *stale*. `agua ports [--json]` lists both (add `--status current` to see the rest). Entries with `portable: false` are never ported.

## Rules

1. **Idiomatic, not transliterated.** Use the target language's conventions, standard library and naming.
2. **Prefer native.** If the language already has an equivalent, add `implementations.<language>.native: "<note>"`
   describing it (and how to get the immutable/other variant) instead of writing a wrapper.
3. **Pass the shared vectors.** Write the language's test adapter (decode the tagged values in
   `docs/CONVENTIONS.md`) and make every applicable case pass. Use `skip` with a reason only when a case cannot
   apply to the language; that is a change to `vectors.json` and needs review.
4. **Rich docblock** with `@snippet <id>@<version>`, the same as any other implementation.
5. **Land as a pull request.** Never commit to `main`. Set `conformsTo` to the entry version you verified against and
   `version` to `1.0.0` for a new port, or bump it for an update.
6. **When vectors change**, other languages become stale; the sweep re-runs and updates them.

## Checks a port PR must pass

`agua build --check` and the language's test job in CI. Locally: `agua test <id> --lang <language>`.
