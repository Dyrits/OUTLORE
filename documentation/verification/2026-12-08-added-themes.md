# Proof: Deep Night, Tide and Parchment join the theme gallery (realm-workspaces task 51)

- **Verdict:** not proven (C5 awaiting the owner)
- **Work:** `20486462`..working tree on `worktree/realm-themes`
- **Agreement:** [task 51](../capabilities/realm-workspaces/tasks/51-added-themes.md), CHG-0954, specification "Crest and theme" and acceptance 12
- **Environment:** macOS (Darwin 25.6.0), Bun, Electron 45.5.0; pictures drawn offscreen by a harness from the app's derived colors, not the running application
- **Date:** 2026-12-08

## Swatches

The colors as the app draws them, for the owner to keep or drop each theme.

![Deep Night, Tide and Parchment, dark and light](2026-12-08-added-themes/swatches.png)

The ten themes side by side: [dark](2026-12-08-added-themes/gallery-dark.png), [light](2026-12-08-added-themes/gallery-light.png).

## Lowest contrast of each

| Theme and Look | Text pairs (4.5) | Label on accent (4.5) | Icons and control borders (3) | Neutral Crest ring (3) | Ring of the Realm in use (3) |
| --- | --- | --- | --- | --- | --- |
| Deep Night dark | 4.63 | 8.05 | 3.07 | 3.07 | 7.07 |
| Deep Night light | 4.52 | 9.26 | 3.01 | 3.41 | 7.86 |
| Tide dark | 4.60 | 9.39 | 3.36 | 3.36 | 7.65 |
| Tide light | 4.52 | 6.54 | 3.03 | 3.48 | 5.58 |
| Parchment dark | 4.54 | 7.77 | 3.40 | 3.40 | 6.56 |
| Parchment light | 4.54 | 6.78 | 3.00 | 3.41 | 5.45 |

The values are Outlore's own: no table or file of Crest Browser was opened for them.
State colors are the existing set Black & white draws (`stateColors.ts`); as in every theme, the readability pass darkens some of them in the light looks (success in all three; warning, its text and yellow in Parchment).

## Claims

| # | Claim | Source | Verdict |
| --- | --- | --- | --- |
| C1 | The three themes are in the gallery after the seven, and a host stores each and returns it | task | proven |
| C2 | Each passes acceptance 12 in both Looks, the ring of the Realm in use included, with none of its own colors moved by the pass | task | proven |
| C3 | Their state colors are existing ones, untinted | task | proven |
| C4 | The existing themes are unchanged | task, "Do not touch" | proven |
| C5 | Each is worth keeping | specification | awaiting human judgment |

## Evidence

- **C1:** `bun run test apps/app/test/foundation/addedThemes.test.ts apps/app/test/foundation/themeGallery.test.ts apps/app/test/foundation/themeRules.test.ts apps/app/test/realms/appearance` and `sh documentation/verification/2026-12-08-added-themes/host.sh` (the host's Realm record tests, 17 per theme, with a real store). Before the change the gallery order tests failed; with Parchment dropped from the contract, its host run fails.
- **C2:** `bun run test apps/app/test/foundation/themeReadability.test.ts apps/app/test/foundation/addedThemes.test.ts apps/app/test/foundation/themeGallery.test.ts`. A faint dim text in Tide fails `addedThemes.test.ts`; a faint accent under a white label in Deep Night fails the known-failures list, which names no added theme.
- **C3:** `addedThemes.test.ts`; a Parchment danger of its own fails it.
- **C4:** no existing palette file is in the diff; `sh documentation/verification/2026-12-08-theme-gallery/tokens.sh e3db590a` still derives the seven as the base did.

The mutations are `python3 -I documentation/verification/2026-12-08-added-themes/mutate.py .`.

## Regressions

| Check | Command | Starting commit | End state |
| --- | --- | --- | --- |
| whole suite | `bun run test` | not run | pass (5199, 28 skipped) |
| app tests | `bun run test apps/app` | pass at task 50 (1963) | pass (2026, 4 skipped) |
| typecheck | `bun run typecheck` | pass at task 50 | pass |
| lint | `bunx biome check .` | not run | pass; 6 warnings and 1 note, all in files this work does not touch |

## Not proven

- C5: the owner's, on a real window and phone.

## Reproduce

```sh
bun run typecheck && bun run test && bunx biome check .
sh documentation/verification/2026-12-08-added-themes/host.sh
python3 -I documentation/verification/2026-12-08-added-themes/mutate.py .
out=$(mktemp -d)
bun documentation/verification/2026-12-08-added-themes/build.ts . "$out"
ELECTRON_RUN_AS_NODE= node_modules/.bin/electron documentation/verification/2026-12-08-added-themes/drive.cjs "$out"
```

Run by the implementer, not rerun by a separate reader.

## New files

`documentation/verification/2026-12-08-added-themes/` (harness, mutations, host check, three pictures).
