# Handoff: Realm interface revision — Crest foundation wrapped up (tasks 45 and 47)

Supersedes: `2026-12-07-2110-realm-crests-foundation-45-47.md`
Workspace: Outlore, branch `iterate/realm-crests` (branched from `iterate/realm-channel` at `13c5ec0`, the tip of pull request 30)

To resume: read this whole file first. Treat every claim in State not marked verified as unverified, and check it against the Sources. Read the superseded handoff only when something here cannot be resolved from this file and its Sources. Confirm what was in flight and what you will do next with the user before starting. Never edit this file: a later state goes into a new handoff.

## Goal

Build the part of batch 4 (themes and Crests) that does not touch the files of pull requests 29 and 30: the Crest import script (task 45), the gallery (task 47) and, once the owner agrees, the artwork and art view (task 46). Done for this branch means 45 and 47 reviewed, proved and in a pull request; task 46 and the rest of batch 4 follow.

## State

- **Work commits** (verified by `git log 13c5ec0..HEAD`): "Add the Crest import script that cleans the owner's set into generated modules (realm-workspaces task 45)", "Add the searchable Crest gallery with Shuffle, not yet used (realm-workspaces task 47)", "Record the Crest foundation: approval, delivery, verification and handoff (CHG-0981, CHG-0982)", "Apply the wrap-up review to the Crest foundation and prove it (CHG-0983, realm-workspaces tasks 45 and 47)".
- **Code** (verified by reading the files): `apps/app/scripts/` holds `crestSvg.ts` (parse, check, clean), `crestModules.ts` (manifest, generated text), `crestImport.ts` (reads the set, writes two modules), `importCrests.ts` (command line), `tsconfig.json`; `apps/app/src/crest/crestSearch.ts` and `crestGallery.tsx` (props `entries`, `renderCrest`, `selected`, `onSelect`; not exported from `crest/index.ts`, used nowhere); tests in `apps/app/test/scripts/` (40) and `apps/app/test/crest/crestGallery.test.ts` (18).
- **Review** (verified: both reviews applied and rechecked by me against code and tests; the reviewers' contexts could not be reused): Standards 36 findings, all resolved or dismissed with reason (kept: `selected` and `onSelect(number)` as task 47 names them; `() => void 0` callbacks). Specifications 9 findings: resolved SPC-01, 03, 06, 07 and the Shuffle and keyboard parts of 08 and 09; dismissed SPC-05 (readonly types are intended); open SPC-02 (the attribute rule is a deny-list; an allow-list needs the real set), SPC-04 (the real run), and the gallery's events and look.
- **Proof** (verified by running now): [2026-12-07-crest-foundation-wrap-up.md](../../documentation/verification/2026-12-07-crest-foundation-wrap-up.md): C1 to C11 and C14 proven (24 mutations each failed the named test), C12 awaiting human judgment, C13 unproven. `bun run typecheck` and `bunx biome check .` exit 0; `bun run test` passed apart from `startupCleanup.test.ts` "starts despite an unremovable file", which fails here because the container runs as root (verify as a normal user).
- **Integration** (verified by `git fetch` and `git ls-remote`): `origin/iterate/realm-channel` is still `13c5ec0`; `origin/iterate/realm-sidebar` has moved to `8f6ea205` (pull request 29 review fixes), so pull request 30's branch will be rebased and this one after it.
- **Dependency change** (verified): `apps/app` has `@types/node` as a dev dependency, `types: ["react"]` and excludes `scripts` and `test/scripts` from the app project, which `tsc -p scripts` checks with Node types.
- **Not done**: task 46; the run on the real set; any live check; `bun run package`.

## Decisions

- New files only, because tasks 44, 49 and batch 5 overlap pull requests 29 and 30 (CHG-0981).
- The gallery takes `entries` and `renderCrest` as props; task 46 binds the generated index and the art view in a thin wrapper and exports from `crest/index.ts`.
- The cleaner fails closed: it also refuses `style`, `xml:base`, `xmlns:`, entities and escapes in values, repeated ids and more than one root (CHG-0983). If the real set needs any of them, that is a decision for the owner, not a bug fix.

## Next

1. Review and merge this pull request after pull request 30 (it is stacked on it); then rebase onto `main`.
2. Owner: go-ahead for task 46 (publishing the 500 Crests cannot be undone) and the run `bun apps/app/scripts/importCrests.ts ~/Downloads/gild-500-crests "$TMPDIR/crests"`, with its count and sizes.
3. Task 46: run the script into `apps/app/src/crest/art/`, add the art view, bind the gallery, exclude the generated files from Biome if too large.
4. After pull requests 29 and 30 merge: approve and run tasks 44, 48 to 52.

## Open questions

- The shape of the real manifest and SVGs, and whether the stricter attribute rules pass them (owner, by the run in Next 2).
- Whether to move the cleaner to an attribute allow-list built from the real set's attributes (SPC-02).

## Sources

- `documentation/capabilities/realm-workspaces/tasks/` (`45`, `46`, `47`), `blueprint.md` (Batch 4), [ADR 0035](../../documentation/architecture-decision-record/0035-crest-artwork-ships-with-the-app-and-a-realm-stores-its-number.md)
- `documentation/changelog/0.3.1-Experimental.md` (`CHG-0981` to `CHG-0983`)
- `documentation/verification/2026-12-07-crest-foundation.md` and `2026-12-07-crest-foundation-wrap-up.md`
