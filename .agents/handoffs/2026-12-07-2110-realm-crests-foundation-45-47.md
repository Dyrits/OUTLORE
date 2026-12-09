# Handoff: Realm interface revision — Crest foundation (tasks 45 and 47)

Supersedes: none (a new line of work beside `2026-12-07-2033-realm-channel-batch-3-wrapped-up.md`, whose pull request 30 this branch sits on).
Workspace: Outlore, branch `iterate/realm-crests` (branched from `iterate/realm-channel` at `13c5ec0`).

To resume: read this whole file first. Treat every claim in State not marked verified as unverified, and check it against the Sources. Confirm what was in flight and what you will do next with the user before starting. Never edit this file: a later state goes into a new handoff.

## Goal

Build the part of batch 4 (themes and Crests) that does not touch the files of pull requests 29 and 30: the Crest import script (task 45), the gallery (task 47) and, once the owner agrees, the artwork and art view (task 46).

## State

- **Tasks 45 and 47 — built and verified by running the checks**: `apps/app/scripts/importCrests.ts`, `scripts/crestSvg.ts` and `scripts/tsconfig.json`; `src/crest/crestSearch.ts` and `crestGallery.tsx`; tests `test/crest/crestSvg.test.ts` (14) and `crestGallery.test.ts` (12). `bun run typecheck` (7 workspaces) and `bunx biome check .` exit 0; `bun run test` passed apart from one root-user artifact (`startupCleanup.test.ts`, unremovable file). See the [verification record](../../documentation/verification/2026-12-07-crest-foundation.md).
- **Deviation from task 47**: the gallery takes `entries` and `renderCrest` as props (the task lists `{selected, onSelect}`), because the generated index and the art view are task 46. Task 46 should bind them in a thin wrapper and then export from `crest/index.ts`.
- **Dependency change**: `apps/app` gained `@types/node` as a dev dependency, its `tsconfig.json` sets `types: ["react"]` and excludes `scripts/importCrests.ts`, and `typecheck` also runs `tsc -p scripts --noEmit`. `bun.lock` changed.
- **Not done**: task 46 (publishing the 500 Crests cannot be undone; it needs the owner's go-ahead), the run on the real set, a live check of the gallery, and any push or pull request.
- **Unverified**: typing in the search and pressing Shuffle in a real window (static markup has no events).

## Decisions

- Start with new files only because task 44 (about 90 files), task 49 (`0089`, Realm contracts, store, sidebar) and batch 5 overlap pull requests 29 and 30 (CHG-0981).
- A manifest may be a list or an object holding it under `crests`; `id` may be digits in a string; only the file name of `svg` is used. These are guesses about the real set that its first run will confirm.

## Next

1. Owner: give the go-ahead for task 46, and run the script on `~/Downloads/gild-500-crests` (or add that folder to the session).
2. Task 46: run the script into `apps/app/src/crest/art/`, add the art view, bind the gallery, exclude the generated files from Biome if too large.
3. After pull requests 29 and 30 merge: rebase onto `main`, then approve and run tasks 44, 48 to 52.

## Open questions

- The shape of the real manifest and SVGs (claim 10 of the record).

## Sources

- `documentation/capabilities/realm-workspaces/tasks/` (`45`, `46`, `47`), `blueprint.md` (Batch 4), [ADR 0035](../../documentation/architecture-decision-record/0035-crest-artwork-ships-with-the-app-and-a-realm-stores-its-number.md)
- `documentation/changelog/0.3.1-Experimental.md` (`CHG-0981`, `CHG-0982`)
