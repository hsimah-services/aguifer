<p align="center"><img src="assets/agua-logo.svg" alt="agua logo" width="96"></p>

# aguifer

**A**gentic **G**eneric **U**tility **A**ssistance. A curated reference library of solved, reusable code snippets for
AI agents. CLI: `agua`. (Spelled with a **g**, from *agua*; not *aquifer*.)

It is not a package anyone depends on. Agents look up a solved problem and copy the implementation into their target
codebase instead of inventing a variant. The value is consistency and one set of standards, especially for things
agents get subtly wrong: memoization, cleanup, edge cases, escaping, accessibility.

aguifer is built on top of **Artechive** as its coding artefact extension: Artechive hosts the library of artefacts, and
aguifer adds the snippets, served beside it at `/agua/`. aguifer holds code you paste *into* other code; standalone
runnable apps are artefacts in Artechive itself. The `agua` CLI and the UI also work without Artechive.

## Use

```sh
npm install && npm link        # once; Node >= 24
agua search "omit keys from object"
agua show collections/remove-by-key --lang typescript
agua add collections/remove-by-key --lang typescript --to src/utils/
agua outdated path/to/repo     # compare @snippet tags in a repo against the library
agua propose strings/escape-html   # scaffold a new entry (on a branch)
agua test collections/remove-by-key
agua ports                     # porting work queue: missing and stale implementations
agua build                     # validate entries, regenerate INDEX.md and schema/
```

For you (not agents): `npm run ui:dev` serves the browsable UI; `npm run ui:build` writes a static site to `ui/dist`.
It searches with the same ranking as `agua search`, shows every language's source, runs each entry's shared vectors
against the real TypeScript source in the browser, and hosts optional interactive demos (`demo.tsx` in an entry).

## Artechive extension

This is how aguifer reaches people: Artechive installs a prebuilt folder and serves it.

`npm run extension:build` packages the UI as an Artechive extension in `dist/extension/`: the static site, a manifest
(`extension.json`) and the results of the test run it just did (`test-results.json`). It needs a clean working tree,
because both files name the commit; pass `-- --allow-dirty` while developing. `npm run extension:serve` then serves the
folder at `/agua/` with Artechive's Content Security Policy (`-- --mount /snippets --port 4180` to vary it).

Entries with a TypeScript implementation and shared vectors also get a Playground tab, in every build.

## For agents

Agents: read [`INDEX.md`](INDEX.md) (small enough to load whole) or use `agua search`. The skills in
[`skills/`](skills) tell agents when and how.

## Layout

| Path | What |
| --- | --- |
| `entries/<category>/<slug>/` | one concept: README frontmatter, `vectors.json`, per-language code and tests |
| `ui/` | the Vite + React UI, generated from entries (`ui/src/generated/` is gitignored) |
| `cli/` | the `agua` CLI (TypeScript, runs directly on Node >= 24) |
| `extension/` | builds and serves the Artechive extension |
| `runners/` | per-language test commands used by `agua test` |
| `skills/` | agent skills: `find-before-building`, `propose-snippet` |
| `schema/` | generated JSON Schemas for entry frontmatter and vectors |
| `docs/` | [conventions](docs/CONVENTIONS.md) and the [porting contract](docs/PORTING.md) |
| `INDEX.md` | generated catalogue |

## Status

Built: every `agua` command (`search`, `show`, `add`, `outdated`, `propose`, `test`, `ports`, `build`), both skills,
two seed entries, the UI and its Artechive extension. Planned: surfacing CI results for non-TypeScript languages in the UI.
