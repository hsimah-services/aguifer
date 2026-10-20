<p align="center"><img src="assets/agua-logo.svg" alt="agua logo" width="96"></p>

# aguifer

**A**gentic **G**eneric **U**tility **A**ssistance. A curated reference library of solved, reusable code snippets for
AI agents. CLI: `agua`. (Spelled with a **g**, from *agua*; not *aquifer*.)

It is not a package anyone depends on. Agents look up a solved problem and copy the implementation into their target
codebase instead of inventing a variant. The value is consistency and one set of standards, especially for things
agents get subtly wrong: memoization, cleanup, edge cases, escaping, accessibility.

aguifer holds code you paste *into* other code. Standalone runnable apps live in Artichive.

## Use

```sh
npm install && npm link        # once; Node >= 24
agua search "omit keys from object"
agua show collections/remove-by-key --lang typescript
agua add collections/remove-by-key --lang typescript --to src/utils/
agua outdated path/to/repo     # compare @snippet tags in a repo against the library
agua build                     # validate entries, regenerate INDEX.md and schema/
```

Agents: read [`INDEX.md`](INDEX.md) (small enough to load whole) or use `agua search`. The skills in
[`skills/`](skills) tell agents when and how.

## Layout

| Path | What |
| --- | --- |
| `entries/<category>/<slug>/` | one concept: README frontmatter, `vectors.json`, per-language code and tests |
| `cli/` | the `agua` CLI (TypeScript, runs directly on Node >= 24) |
| `skills/` | agent skills: `find-before-building`, `propose-snippet` |
| `schema/` | generated JSON Schemas for entry frontmatter and vectors |
| `docs/` | [conventions](docs/CONVENTIONS.md) and the [porting contract](docs/PORTING.md) |
| `INDEX.md` | generated catalogue |

## Status

Built: `agua search | show | add | outdated | build`, both skills, two seed entries. Planned: `propose`, `test`,
`ports`, and the Vite UI.
