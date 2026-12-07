# Proof: the Crest foundation after the wrap-up review (tasks 45 and 47)

- **Verdict:** Not proven as a whole: every automated claim is proven; the run on the real Crest set and the gallery's events and look are not.
- **Work:** `13c5ec0`..working tree on `c9b9c57` (branch `iterate/realm-crests`; supplements [2026-12-07-crest-foundation.md](2026-12-07-crest-foundation.md), whose claims 1 to 8 this record supersedes)
- **Agreement:** [tasks 45, 46 and 47](../capabilities/realm-workspaces/tasks/), [ADR 0035](../architecture-decision-record/0035-crest-artwork-ships-with-the-app-and-a-realm-stores-its-number.md), the blueprint's Crest import and Crest gallery paragraphs, CHG-0981.
- **Environment:** Linux container running as root, bun 1.4.4, node 22, vitest 5.1.2 (the repository's pinned versions); no app window; the Crest set is not reachable.
- **Date:** 2026-12-07

## Claims

| # | Claim | Source | Verdict |
| --- | --- | --- | --- |
| C1 | The cleaner refuses an element outside the allow list, naming it | task 45, decisions | proven |
| C2 | It refuses an `on*` attribute, a link attribute (`href`, `xlink:href`, any letter case), a `style`, an `xml:base` and an `xmlns:` declaration | task 45; review SPC-01, SPC-02 | proven |
| C3 | It refuses any `url(` that is not a local id (any letter case), a value that spells one with an entity or an escape, a reference to an undeclared id or to one the cleaning removed, and an id declared twice | task 45; review SPC-01, SPC-03 | proven |
| C4 | It refuses a DOCTYPE, text between elements, an element that closes nothing or is never closed, and a file that is not one `svg` element | task 45; review SPC-03 | proven |
| C5 | It removes the title, `filter`, `feGaussianBlur`, the group using `filter="url(#outer)"` (however quoted or spaced), `aria-label` and `role`, and leaves no blank between tags | task 45, decisions | proven |
| C6 | It prefixes every id and every reference (quoted ones too) with `c<number>-` | task 45, decisions | proven |
| C7 | The manifest reads as a list or under `crests`, with `id` a whole number from 1 or digits; it refuses a bad id, a missing text field and a repeated number | task 45 | proven |
| C8 | The generated modules list the Crests by number and carry every field; the index is typed with the gallery's own `CrestSearchEntry` | task 45, decisions | proven |
| C9 | `importCrestSet` writes only the two generated modules, never reads `png/`, reads a Crest's file by its name alone, writes nothing when a Crest is refused, and names the file or the manifest in a failure | task 45; review SPC-06 | proven |
| C10 | The search ignores case, matches name, family or symbol (not shape), needs every word to match, and Shuffle picks another match or nothing | task 47 | proven |
| C11 | The gallery shows a button named after each Crest, marks only the selected one (`aria-pressed`), draws each with the given renderer, labels the search field, disables Shuffle when no other Crest could be picked, and says `No Crest by that name.` | task 47; review SPC-07, SPC-09 | proven (as static markup) |
| C12 | Typing in the search narrows the grid, pressing Shuffle selects a Crest, a tap while the keyboard is open selects it, and the grid looks right on desktop and phone | task 47 | awaiting human judgment |
| C13 | The script gives 500 entries on the owner's real set | task 45 acceptance | unproven |
| C14 | No regression: 7-workspace typecheck, Biome, the whole suite | repository checks | proven apart from one pre-existing environment failure |

## Evidence

### C1 to C9: the cleaner, the manifest, the modules and the import

- **Check:** `bunx vitest run apps/app/test/scripts` (40 tests in `crestSvg.test.ts`, `crestModules.test.ts`, `crestImport.test.ts`; the last uses a real temporary folder with made-up Crests).
- **Shown able to fail:** mutation, in a separate `git worktree` of the end state (removed afterwards; the checkout was not touched): dropping the element allow-list check, the `on*` rule, the `i` flag of the `url(` pattern, the shadow group test, the removal of `title`, of `aria-label`/`role`, the id prefix, the reference prefix, the repeated-id check, the one-root check, the removed-id check, the repeated-number check, the `< 1` bound, the sort by number, the file-name-only read and the file naming in failures each made at least one of those tests fail, with the expected test named.
- **Result:** 40 passed; each mutation above failed 1 to 10 tests.
- **Reproduced:** by the same author from a clean shell (`bunx vitest run apps/app/test/scripts apps/app/test/crest`: 70 passed); not by a fresh-context agent.

### C10 and C11: the search and the gallery

- **Check:** `bunx vitest run apps/app/test/crest/crestGallery.test.ts` (18 tests; the gallery is rendered as static markup under `ThemeProvider`).
- **Shown able to fail:** mutation, same method: no `toLowerCase`, no exclusion of the current Crest, shape added to the searched fields, `every` changed to `some`, Shuffle never disabled, no `aria-pressed`, no `accessibilityLabel`, a different empty message: each failed the test that names it.
- **Result:** 18 passed.
- **Reproduced:** as above.

### C13 and C12: not proven

- The set is outside the folder this session could reach and a request for it was refused; the gallery has no screen yet. See Not proven.

### C14: regressions

- See the table.

## Regressions

| Check | Command | Starting commit | End state |
| --- | --- | --- | --- |
| Typecheck, 7 workspaces (the app's now also `tsc -p scripts`) | `bun run typecheck` | pass in the recorded run of pull request 30 (not rerun here) | pass |
| Biome | `bunx biome check .` | pass in the same record (not rerun here) | pass (6 warnings and 1 info, all pre-existing) |
| Whole suite | `bun run test` | pass in the recorded run of pull request 30 | 600 files and 5,059 tests passed, 5 files and 63 tests skipped, 1 test failed |

The failing test is `packages/service/test/work/startupCleanup.test.ts`, "starts despite an unremovable file and retries on the next start". It makes a folder read-only with `chmod 0o500` and expects a write to fail; this container runs as root, which ignores the mode. The same file also failed in a worktree of the starting commit run here, so the work did not cause it; run it as a normal user to settle it.

## Not proven

- **C13**: run `bun apps/app/scripts/importCrests.ts ~/Downloads/gild-500-crests "${TMPDIR:-/tmp}/crests"`. The script reads a manifest that is a list (or an object holding it under `crests`) whose entries have `id` (a whole number from 1, or digits), `name`, `family`, `symbol`, `shape` and `svg`; it reads each file by its name in `svg/`. It refuses `style`, `xml:base`, `xmlns:` declarations, entities and escapes in any attribute value, and a repeated id, which the review added and which the real set may use. A refusal names the file; whether the rule is too strict for the set is for the owner to say.
- **C12**: the owner looks at the gallery on desktop and phone once task 46 gives it art (cell size, the last row's width with 5 columns, the selected Crest's ring, the nested scroll of `maxHeight: 320`), and types, shuffles and taps with the keyboard open.

## Reproduce

```sh
bun install --frozen-lockfile
bun run typecheck
bunx biome check .
bunx vitest run apps/app/test/scripts apps/app/test/crest
bun run test
```

## New files

Committed with the work: `apps/app/scripts/crestModules.ts`, `crestImport.ts`, `apps/app/test/scripts/crestModules.test.ts`, `crestImport.test.ts`, and `crestSvg.test.ts` moved from `apps/app/test/crest/`. The mutation script was a scratch file under `/tmp` and is not kept.
