# Proof: a Realm's theme is chosen by pressing its preview (realm-workspaces task 50)

- **Verdict:** not proven (C5 failed for the ring of the Realm in use; C6 awaiting human judgment)
- **Work:** `e3db590a`..working tree on `worktree/realm-themes`
- **Agreement:** [task 50](../capabilities/realm-workspaces/tasks/50-theme-gallery-ui.md), specification "Crest and theme" and acceptance 12, blueprint Batch 4
- **Environment:** macOS (Darwin 25.6.0), Bun, Electron 45.5.0; the components drawn offscreen by a harness with a fake client and no host, not the running application
- **Date:** 2026-12-08

## Claims

| # | Claim | Source | Verdict |
| --- | --- | --- | --- |
| C1 | Create Realm, a Realm's settings and the Workshop's Look card show the same gallery, one preview per ready-made theme | task | proven |
| C2 | A preview shows background, surface, text and accent in the Look being edited, System following the system | task | proven |
| C3 | A preview is a button named by its theme, the Realm's own one pressed, and pressing it applies at once | task | proven |
| C4 | Drawing from the registry leaves every existing theme's colors, state tones and style as they were | task, "Do not touch" | proven |
| C5 | Every theme in each Look reaches 4.5:1 for text pairs and 3:1 for icons, control borders and the Crest ring | acceptance 12 | failed |
| C6 | The themes can be told apart, on desktop and on a phone | specification | awaiting human judgment |

## Evidence

### C1, C3: the gallery and its press

- **Check:** `build.ts` and `drive.cjs` in [the folder](2026-12-08-theme-gallery/); `bun run test apps/app/test/realms/appearance`.
- **Shown able to fail:** with `onPress` emptied, no surface changes its pressed preview, page color or request; with `isChosen` always false, 2 tests fail.
- **Result:** 7 previews on each surface. A press moves the pressed state to Tokyo Night; the active Realm's page color changes at once (`#282c33` to `#1a1b26` in Dark), another Realm's card sends `UpdateRealm`, Create Realm keeps it in the draft. No console error. [Dark](2026-12-08-theme-gallery/gallery-dark.png), [light](2026-12-08-theme-gallery/gallery-light.png), [Create Realm](2026-12-08-theme-gallery/create-realm.png).
- **Reproduced:** see Reproduce.

### C2: colors in the Look

- **Check:** `bun run test apps/app/test/realms/appearance/themePreviews.test.ts`.
- **Shown able to fail:** with the Look forced to Dark, 2 tests fail.
- **Result:** pass.
- **Reproduced:** see Reproduce.

### C4: nothing recolored

- **Check:** `sh documentation/verification/2026-12-08-theme-gallery/tokens.sh e3db590a`, which derives every theme with the base's code and with this one.
- **Shown able to fail:** a registry entry given another theme's palette fails `foundation/themes/themeGallery.test.ts`.
- **Result:** equal for 7 themes, 2 Looks, 2 contrast settings.
- **Reproduced:** see Reproduce.

### C5: contrast

- **Check:** `bun run test apps/app/test/foundation/themeReadability.test.ts`, over the registry, on the colors as drawn (the readability pass applied).
- **Shown able to fail:** without the graphic pairs' tightening 2 tests fail; the neutral ring drawn in the hairline color fails 1; the active ring drawn in `accentText` fails the known-failures list.
- **Result:** every text pair, icon, control border and the neutral Crest ring passes. The ring of the Realm in use is the accent, which is below 3:1 on some surface in: Iskios Dark (2.88), Rosé Pine Dark (2.99), Flexoki Dark (2.40), Tokyo Night Dark (2.27); under Increased Contrast (floor 4.5) those four and Catppuccin Dark. The test names them; no theme value was changed. The same accent outlines the chosen Crest in the Crest gallery. Drawing both in `accentText`, already held to 4.5:1 on these surfaces, would clear them: the owner decides.
- **Reproduced:** see Reproduce.

## Regressions

| Check | Command | Starting commit | End state |
| --- | --- | --- | --- |
| app tests | `bun run test apps/app` | not run | pass (1963, 4 skipped) |
| desktop tests | `bun run test apps/desktop` | not run | pass (185) |
| typecheck | `bun run typecheck` | not run | pass |
| lint | `bunx biome check apps` | not run | pass, 1 note in an untouched file (`ui/radioKeys.ts`) |

The whole suite is run with task 51, which follows on the same branch.

## Not proven

- C5: as above.
- C6: the owner's eyes on a real window and a real phone; Android drawing was not tried.
- Not built: the blueprint's "each theme also names its desktop icon colors". Every theme keeps the original Dock icon, as before and as the glossary says; no icon artwork or recoloring exists, and the specification asks for none.

## Reproduce

```sh
bun run typecheck && bun run test apps/app && bun run test apps/desktop && bunx biome check apps
sh documentation/verification/2026-12-08-theme-gallery/tokens.sh e3db590a
out=$(mktemp -d)
bun documentation/verification/2026-12-08-theme-gallery/build.ts . "$out"
ELECTRON_RUN_AS_NODE= node_modules/.bin/electron documentation/verification/2026-12-08-theme-gallery/drive.cjs "$out"
python3 -I documentation/verification/2026-12-08-theme-gallery/mutate.py . "$(mktemp -d)"
```

Rerun by the implementer from an emptied environment (`env -i`), not by a separate reader: every result matched.
The mutations were applied to the task's own worktree and each file put back; `git diff` was the same before and after.

## New files

`documentation/verification/2026-12-08-theme-gallery/` (harness, mutations, token comparison, three screenshots).
