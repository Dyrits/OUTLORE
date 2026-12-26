# Proof: text size and density for this device (CHG-1081)

- **Verdict:** proven, with appearance awaiting the owner's eye
- **Work:** working tree on d4031dec (branch iterate/redesign-text-size)
- **Agreement:** the mockup WorkshopLook the owner approved on 2026-12-25; documentation/art-direction/2026-12-25-interface-redesign.md, batch 8; the conversation-panes specification, Look and feel
- **Environment:** Linux cloud container, Bun, Vitest through the repository's Electron; the demo app (Expo web in Electron, fake harnesses) driven over CDP
- **Date:** 2026-12-26

## Claims

| # | Claim | Verdict |
| --- | --- | --- |
| C1 | Look and feel offers Text size and Density on a wide window, and Text size alone on a narrow one | proven |
| C2 | Large text grows the type of the app, including what is typed in the message box, and is kept across a reload | proven |
| C3 | Compact draws the rows of the sidebar's tree and Status view closer | proven |
| C4 | Both choices are kept on the device | proven |
| C5 | With Default and Comfortable, the app is drawn as before | proven |
| C6 | The pages look right (`pages.jpg`) | awaiting human judgment |

## Evidence

### C1 to C3

- **Check:** `live-checks.py` against the demo app (9 checks); `test/settings/lookSection.test.ts`, `test/foundation/displayPreference.test.ts`
- **Shown able to fail:** the live checks give 0 of 9 on d4031dec; `mutations.py` catches "large scales nothing", "sheets left unscaled", "compact ignored by the tree" and "Density offered on a narrow window"
- **Result:** 9 of 9 pass (sidebar type 12 to 14 px, page type 14 to 16 px, message box 14 to 16 px, sidebar entry 32 to 26 px, tree row 30 to 26 px, Status row 61 to 55 px)

### C4

- **Check:** "keeps each choice on the device" in `test/foundation/displayPreference.test.ts` (the write); the live checks "the size is kept across a reload" and "the density is kept across a reload" (the read back)
- **Shown able to fail:** mutation "choice not stored"
- **Result:** pass

### C5

- **Check:** `default-drawing.py` on d4031dec and on the work, with both preferences cleared, then `compare.py`: seven pages, every line of text both builds show, its size, line height and control height
- **Shown able to fail:** the same size and row figures move under Large and Compact (C2, C3)
- **Result:** 419 texts compared, none drawn differently. Lines only one build showed are the demo's data (counts, quests created between the runs). Colour and position are not compared; by reading, at scale 1 the themed sheets are built as before and every compact value sits behind a test of the choice

## Regressions

| Check | Command | Starting commit | End state |
| --- | --- | --- | --- |
| Tests | `ELECTRON_RUN_AS_NODE=1 node_modules/.bin/electron node_modules/vitest/vitest.mjs run` | not run | pass: 732 files, 5815 tests (5 files, 64 tests skipped) |
| Typecheck | `bun run typecheck` | not run | pass |
| Lint | `bun run check` | 6 warnings, 1 info | 6 warnings, 1 info |
| Build | `cd apps/desktop && bun run build` | not run | pass |

## Not proven

Compact rows in the Inbox, the settings rows and the channel's Quests and Rituals lists are set in the same way but not measured. Small text is covered by the scaling test, not looked at. Text drawn outside the themed sheets keeps its size where it is not scaled by hand: terminal output, budget meters and crest initials. Native phones were not run; the choice is stored in the same device store as the sidebar's mode.

C6 needs the owner.

## Reproduce

```sh
node node_modules/vitest/vitest.mjs run apps/app/test/foundation apps/app/test/settings apps/app/test/shell
python3 documentation/verification/2026-12-26-redesign-text-size/mutations.py
bun run typecheck && bun run check
# With the demo app open and its debugger on port 9377:
python3 documentation/verification/2026-12-26-redesign-text-size/live-checks.py
# Once with the demo serving d4031dec, once with the work:
python3 documentation/verification/2026-12-26-redesign-text-size/default-drawing.py before.json   # then after.json
python3 documentation/verification/2026-12-26-redesign-text-size/compare.py before.json after.json
```

## Reproduction

A fresh subagent reran the scoped tests (1443 passed), the mutations (5 of 5), typecheck, lint and the live checks (7 of 7 then), all matching, with the tree unchanged. It found three claims thinner than stated: the "tree row" figure measured a sidebar entry, density was not read back after a reload, and C5 rested on reading the code. The tree row and density checks and `default-drawing.py` were added for them and run here, after that reproduction, then rerun from a clean shell with the same results (9 of 9; 419 texts, none different).

## New files

`apps/app/src/foundation/displayPreference.ts`, `apps/app/src/foundation/displayPreferenceRules.ts`, `apps/app/test/foundation/displayPreference.test.ts`, and the folder `documentation/verification/2026-12-26-redesign-text-size/`.

## After the pull request's review

CodeRabbit's four findings on pull request 97 were about the scripts, addressed on 2026-12-26:

- `compare.py` compares each text's full set of styles, so one changed occurrence is no longer hidden by an unchanged one. Under it, `d4031dec` against this work shows no difference on seven pages (414 texts). Both runs must start from the same screen: run `default-drawing.py` once and discard it before `before.json`, or the start page differs by what is open.
- `live-checks.py` selects the Default text size before measuring, and exits nonzero when a check fails: 9 of 9 pass.
- `mutations.py` exits nonzero unless every mutation is caught and refuses a main checkout: 5 of 5 caught in a scratch worktree.
