---
name: propose-snippet
description: Use when you want to add a new entry to the aguifer reference library, or change, fix or port an existing one. All changes go in as proposals or pull requests for the owner's review, never as direct commits to main.
---

# Propose a snippet

**Never commit to `main` and never merge your own PR.** aguifer is the owner's curated standard; every addition or
change is a proposal for review. (The library is `aguifer` with a g, CLI `agua`, not `aquifer`.)

## Before writing anything

1. **Check for near-duplicates.** Search with several phrasings of the concept, its synonyms and likely names:
   ```
   agua search "toggle boolean"
   agua search useToggle
   ```
   A near-duplicate (`useToggle` vs the existing `react/use-boolean`) should be an alias, a note, or a version bump
   on the existing entry, not a second entry. State in the proposal which existing entries you checked and why
   this is distinct.
2. **Check scope.** aguifer holds code you paste *into* other code. A standalone runnable app belongs in
   Artechive, the tool aguifer extends.
   Prefer problems agents get subtly wrong; skip trivia a one-liner covers.

## Making the proposal

Create a branch first: `git switch -c propose/<category>-<slug>`. Then scaffold with
`agua propose <category>/<slug> [--lang typescript|php] [--not-portable]` (it refuses on `main`, and refuses
near-duplicates unless you pass `--confirm-distinct` after reviewing them). Fill in every `TODO`; `agua build`
rejects the entry until you do. Follow `docs/CONVENTIONS.md`:

- `entries/<category>/<slug>/README.md` with the frontmatter, describing *when* to use it (docblocks describe the API
  and do not repeat this).
- A rich docblock on every implementation, including `@snippet <id>@<version>`.
- `vectors.json` for portable entries, plus idiomatic tests that load it. Edge cases are the point.
- A benchmark per language if (and only if) you make a performance claim; otherwise drop the claim.
- Version bumps for changes: implementation `version`, plus entry `version` and `changelog` when the contract or
  vectors change. If the contract changes, other languages become stale; do not hand-edit them in the same PR.

Then run `agua build` (must pass) and `agua test <id>`, and open a pull request. The PR
description lists: what it is, the near-duplicate check, versions bumped, and anything you are unsure about.
