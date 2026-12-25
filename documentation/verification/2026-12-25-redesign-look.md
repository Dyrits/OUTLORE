# Proof: the Outlore theme and its typeface

- **Verdict:** not proven: the behaviour claims are proven; the look awaits the owner's judgment, and no Android device or packaged app was run
- **Work:** working tree on c60e248 (CHG-1065)
- **Agreement:** the owner's request of 2026-12-25 and [the redesign plan](../art-direction/2026-12-25-interface-redesign.md), batch 2
- **Environment:** Linux cloud container, Electron under xvfb showing the Expo web server (`CI=1`, so restarted after each change), the fake harness with scripted demo data, window 1440 by 900
- **Date:** 2026-12-25

## Claims

| # | Claim | Source | Verdict |
| --- | --- | --- | --- |
| C1 | The gallery offers Outlore first | plan | proven |
| C2 | Under Outlore, the text of the app's screens is set in Schibsted Grotesk (code, terminals and the drag grip aside), and its faces load from the app | plan, review finding | proven |
| C3 | The other themes keep the system typeface | diff | proven |
| C4 | Each gallery sample shows its theme's own typeface | review finding | proven |
| C5 | No Realm changes theme by itself: a new one still starts in Iskios, and adoption of a stored theme still works | changelog | proven |
| C6 | Outlore's colors are readable in Light and Dark | requirements | proven |
| C7 | The web export and the Android project carry the five faces | diff | proven for the files; not run on a device or packaged app |
| C8 | The font's licence ships with the web and desktop builds | diff | proven |
| C9 | The look itself | owner's request | awaiting human judgment |
| C10 | The terminal's error line reads on its panel in every theme | CodeRabbit | proven by measure; no terminal error was produced on screen |

## Evidence

"Live" is [live-checks.py](2026-12-25-redesign-look/live-checks.py) on the running app; "every screen" is [every-screen.py](2026-12-25-redesign-look/every-screen.py), run after it.

### C1 to C4: the gallery and the typeface

- **Check:** live, then every screen.
- **Result:** `PASS C1 ['Outlore', 'One', 'Flexoki']`, `PASS C4 ['"Schibsted Grotesk"', 'system-ui']`, `PASS C3 {'-apple-system': 9, 'system-ui': 119}`, `PASS C2 {'"Schibsted Grotesk"': 128}`, `PASS C2b ['400 italic', '400 normal', '500 normal', '600 normal', '700 normal']`. Every screen: `PASS C2 ... 30 screens` (Outpost and Quest tabs, search, Inbox, the New Realm and New Outpost dialogs, ten Workshop sections, four phone screens). C3 is checked against one classic theme, One.
- **Shown able to fail:**
  - Starting code: `FAIL C1 ['One', 'Flexoki']`, then the script stops because there is no Outlore to choose.
  - `themeContext.tsx` with `const isShared = true`: `FAIL C2` (9 reply lines in the system face).
  - `themeContext.tsx` with `isShared = false` and every theme filled with Schibsted Grotesk: `FAIL C3`.
  - The size fixes undone (the eight files that give a text style its `fontSize`): every screen prints `FAIL C2` with `Studio (this computer)` in the New Realm dialog. The other places fixed (an empty quest column, a quest list error, the terminal's exit line, a connector's secret field, the menu tick) are not reached by the demo data; they were found by reading the source.
  - `themeGalleryRows.tsx` without `fontFamily: sans` on the sample: `FAIL C4 ['-apple-system', '-apple-system']`.
  - `index.ts` without `registerWebFonts()`: `FAIL C2b []` (the font rules are never added). After the review, C2b asks for all five faces: with the italic face's rule removed it prints `FAIL C2b` and lists the four others. `fonts-in-export.ts`, given a folder with a trailing slash, printed `MISSING` for every face before it normalized the path.
- **Reproduced:** yes, see Reproduction.

### C5: no Realm changes theme

- **Check:** `packages/service/test/work/realmRecords.test.ts`, `apps/app/test/realms/realmStoreAppearance.test.ts`, `apps/app/test/realms/realmStoreSync.test.ts`.
- **Result:** pass in the full suite.
- **Shown able to fail:** `defaultRealmTheme` in `packages/contracts/src/realms.ts` set to Outlore: 7 adoption tests fail in those three files, and 3 more in `apps/app/test/realmManagement/realmCreationRules.test.ts` and `packages/service/test/core/realmGalleryMigration.test.ts`, which catch a new Realm no longer starting in Iskios.
- **Reproduced:** yes, see Reproduction.

### C6: readable colors

- **Check:** `apps/app/test/foundation/addedThemes.test.ts`.
- **Result:** pass.
- **Shown able to fail:** the light `textDim` in `outlorePalettes.ts` set to `#aab0bd`: "needs none of its own colors moved to be readable" fails.
- **Reproduced:** yes, see Reproduction.

### C7: the faces in each build

- **Check:** `CI=1 bunx expo export --platform web --output-dir <dir>` and `CI=1 bunx expo prebuild --platform android --no-install` in `apps/app` (remove `android/` afterwards); `apps/app/test/foundation/webFontRules.test.ts` and `apps/app/test/scripts/webFonts.test.ts`.
- **Result:** the export holds the five files in `fonts/`, and `bun documentation/verification/2026-12-25-redesign-look/fonts-in-export.ts <dir>` shows the desktop's `appFileOf` resolving each `/fonts/...` request inside it (`MISSING` on a folder without them). Prebuild writes `res/font/xml_schibsted_grotesk.xml` with 400, 400 italic, 500, 600 and 700, and `addCustomFont(this, "Schibsted Grotesk", ...)` in `MainApplication.kt`.
- **Shown able to fail:** prebuild on the starting code writes no `res/font` folder; the last weight in `app.json` set to 800: "builds the Android app with the same family and faces" fails.
- **Reproduced:** yes, see Reproduction.

### C8: licence

- **Check:** `grep -ci "open font license" apps/app/public/third-party-notices.txt`.
- **Result:** 3.
- **Shown able to fail:** 0 on the starting code.
- **Reproduced:** yes, see Reproduction.

The Android app has no notices file: there, only the notice inside each font file travels with it.

### C9: the look

Screenshots: [a quest, light](2026-12-25-redesign-look/quest-light.jpg), [dark](2026-12-25-redesign-look/quest-dark.jpg), [the gallery](2026-12-25-redesign-look/gallery.jpg), [a phone width](2026-12-25-redesign-look/phone.jpg). The layout is still the old one: later batches change it.

### C10: the terminal's error line

- **Check:** `bun documentation/verification/2026-12-25-redesign-look/terminal-contrast.ts`.
- **Result:** `dangerText` on `accentSoft` is between 4.58:1 and 7.28:1 over the eleven themes, both looks.
- **Shown able to fail:** the color used before, `marker`, measures 1.00:1 to 1.24:1.
- **Reproduced:** by the author only; added after the reproduction.

## Reproduction

A fresh-context agent, given this proof, reran every check and mutation on 2026-12-25. All matched but one: C2 as first worded ("every text") was false, `Studio (this computer)` in the New Realm dialog being drawn in the system face, since the typeface was only filled into styles that give a size. The styles that gave none were then given one, and `every-screen.py` was added. A second fresh-context agent reran that check and its mutation: both matched.

## Regressions

| Check | Command | Starting commit | End state |
| --- | --- | --- | --- |
| Tests | `bun run test` | pass (batch 1 proof) | pass: 702 files, 5676 passed, 64 skipped, rerun after the size fixes |
| Typecheck | `bun run typecheck` | pass | pass |
| Lint | `bun run check` | 6 warnings | the same 6 warnings |
| Desktop build | `bun run build` in `apps/desktop` | not run | pass |

## Not proven

- C7 on a device and in a packaged desktop app: neither can run here. Installing the next release proves both.
- C9: the owner's judgment.

## Reproduce

```sh
bun install && bun run typecheck && bun run check && bun run test
# Live checks: start the app on the fake harness with demo data (see documentation/readme/recording/;
# its demo-harness.patch needs its two hunks re-applied by hand), with --remote-debugging-port=9377, then
python3 documentation/verification/2026-12-25-redesign-look/live-checks.py
python3 documentation/verification/2026-12-25-redesign-look/every-screen.py
python3 documentation/verification/2026-12-25-redesign-look/screens.py <existing folder>
# The builds
(cd apps/app && CI=1 bunx expo export --platform web --output-dir <dir> && CI=1 bunx expo prebuild --platform android --no-install)
bun documentation/verification/2026-12-25-redesign-look/fonts-in-export.ts <dir>
(cd apps/desktop && bun run build)
# Mutations: each "shown able to fail" line above, in a second worktree.
```

## New files

`live-checks.py`, `every-screen.py`, `screens.py`, `fonts-in-export.ts`, `terminal-contrast.ts` and the four screenshots beside them; `test/foundation/typeface.test.ts`, `test/foundation/webFontRules.test.ts` and `test/scripts/webFonts.test.ts` in `apps/app`.
