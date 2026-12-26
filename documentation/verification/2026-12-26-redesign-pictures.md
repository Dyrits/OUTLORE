# Proof: a channel's quote line, and the README's pictures (CHG-1086)

- **Verdict:** awaiting human judgment as a whole: C1 to C3 proven in the desktop window; C4, how the pictures look, awaits the owner.
- **Work:** working tree on `4e95934`, branch `iterate/redesign-pictures`.
- **Agreement:** the [redesign plan](../art-direction/2026-12-25-interface-redesign.md), batch 10.
- **Environment:** Linux cloud container. Electron over the Expo web build with demo data, over CDP on port 9377.
- **Date:** 2026-12-26

## Claims

| # | Claim | Verdict |
| --- | --- | --- |
| C1 | A quest's answer under a long quoted line stays inside the channel's column | proven |
| C2 | The quoted line names what it mentions, also when the excerpt's limit cuts a token | proven |
| C3 | `hero.py` takes the six README pictures from a freshly seeded demo, at twice the window's size | proven |
| C4 | The pictures show the redesign well | awaiting human judgment |

## Evidence

- **C1, C2 live:** [live-checks.py](2026-12-26-redesign-pictures/live-checks.py), run on the demo `hero.py` leaves. With the app's sources at `4e95934`, "ends inside its column" and "names what it mentions" fail (the line ends at 952 of a column ending at 830); with the change, all 3 pass. The names alone also shorten this line enough to fit, so the style fix is shown apart: with it and the raw identifier still in the line, the line ends at 822.
- **C2 test:** `node node_modules/vitest/vitest.mjs run apps/app/test/conversation/questAnswerHeader.test.ts`, 4 pass. In a worktree of `4e95934` with the new test, 1 fails.
- **C3:** after `bash /tmp/outlore-demo/scripts/reset.sh` on an emptied data folder, `python3 documentation/readme/recording/hero.py` saved all six: five at 2880 by 1800 and the phone at 824 by 1784. `git apply --check documentation/readme/recording/demo-harness.patch` passes on this tree; before this change it did not apply.
- **C4:** the six PNGs in [documentation/readme](../readme/).

## Regressions

| Check | Command | End state |
| --- | --- | --- |
| Full suite | `ELECTRON_RUN_AS_NODE=1 node_modules/.bin/electron node_modules/vitest/vitest.mjs run` | 740 files, 5864 tests pass; 5 files and 64 tests skipped. One service test (`forwarding`) passed on its retry; the change does not touch the service |
| Types | `bun run typecheck` | pass |
| Lint | `bun run check` | baseline: 6 warnings, 1 info |
| Desktop build | `cd apps/desktop && bun run build` | pass |

## Review

A second agent with fresh context reviewed the diff and found three faults, all fixed: a token cut inside its first word still showed, the Inbox picture's caption claimed a selected row, and the demo patch no longer applied.

## Reproduction

A second agent matched C1 to C3: 3 of 3 live checks here and 2 failing on the earlier sources, 4 tests here and 1 failing before, and the six pictures showing the same screens from emptied demo data, timestamps aside. It also measured the style fix apart from the names (above).

Both of us launched the app with a copy of `launch.sh` changed for a Linux container (`xvfb-run`, no `zsh`); the guide's own `launch.sh` was not run. The copy of `ids.py` used also carried two scripted replies that `hero.py` adds itself.

Not checked: the Android app, a packaged app, a real harness, the GIF scenes under the new interface, and the other themes' channel.
