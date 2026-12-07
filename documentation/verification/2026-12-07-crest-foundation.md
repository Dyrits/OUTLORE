# Verification of the Crest foundation, tasks 45 and 47 (`iterate/realm-crests`)

Branch `iterate/realm-crests`, branched from `iterate/realm-channel` at `13c5ec0` (pull request 30), so it holds every task of batches 1 to 3. Tasks 45 and 47 are built; task 46 waits for the owner's go-ahead to publish the artwork.

## Overall verdict

Automated checks **proven**; the run on the real Crest set and the gallery on screen are **unproven** and the owner's.

## Claims and verdicts

| # | Claim | Evidence and reproduction | Verdict |
| --- | --- | --- | --- |
| 1 | An element outside the allow list, an `on*` or `href` attribute, a `url(` that is not a local id, a reference to an undeclared or removed id, a DOCTYPE and text between elements each fail, naming the cause | `bunx vitest run apps/app/test/scripts/crestSvg.test.ts` (14 tests) | **proven** |
| 2 | The title, `filter`, `feGaussianBlur`, the group using `filter="url(#outer)"`, `aria-label` and `role` are removed, every id and reference takes `c<number>-`, and no blank is left between tags | same | **proven** |
| 3 | The manifest is read as a list or under `crests`; an entry without a whole positive id, a text field, or with a repeated number fails | same | **proven** |
| 4 | `importCrests.ts` writes both generated modules and fails with exit 1 on an unreadable set | run by hand on a two-entry made-up set: "2 Crests written", ids `c1-a` and `c2-a`; a missing folder printed the error and exited 1 | **proven** on made-up data |
| 5 | The search keeps all Crests for a blank query, matches name, family or symbol ignoring case, needs every word to match, and does not search the shape; Shuffle picks another match or nothing | `bunx vitest run apps/app/test/crest/crestGallery.test.ts` (12 tests) | **proven** |
| 6 | The gallery renders a radio button named after each Crest, marks only the selected one `aria-checked`, draws each with the given renderer, labels its search field, and shows `No Crest by that name.` | same, as static markup | **proven** |
| 7 | Typing in the search narrows the grid and pressing Shuffle selects another Crest | not exercised: the test renders static markup, which has no events; the rules behind both are claim 5 | **unproven** |
| 8 | `bun run typecheck` (7 workspaces, now also `tsc -p scripts` in `apps/app`), `bunx biome check .` | exit 0; Biome 6 warnings and 1 info, all pre-existing | **proven** |
| 9 | The whole suite shows no regression | `bun run test`: 598 files and 5,027 tests passed, 5 files and 63 tests skipped, 1 failed. The failure, `startupCleanup.test.ts` "starts despite an unremovable file", sets a folder to mode `0500` and expects a write to fail; this session runs as root, which ignores the mode. The same test passed in the recorded run of pull request 30 | **proven** apart from that test, which needs a run as a normal user |
| 10 | The script on the owner's real set gives 500 entries | the set (`~/Downloads/gild-500-crests`) is outside the folder this session could reach and a request for it was refused | **unproven** |

## For the owner

- Run `bun apps/app/scripts/importCrests.ts ~/Downloads/gild-500-crests "${TMPDIR:-/tmp}/crests"` and read the count and the two sizes it prints. The script accepts a manifest that is a list, or an object holding the list under `crests`, with `id` as a whole number or digits, and `svg` as a path whose file name is read from the set's `svg/` folder; a set shaped otherwise fails with the entry named, so the first run shows if the shape needs a change.
- The gallery has no screen yet; its look is judged with task 46 and the Create Realm screen of task 49.
