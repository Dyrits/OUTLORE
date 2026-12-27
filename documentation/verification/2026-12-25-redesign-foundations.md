# Proof: the foundations of the interface redesign

- **Verdict:** not proven: the behaviour claims are proven; the look awaits the owner's judgment
- **Work:** working tree on 805a71c (CHG-1064)
- **Agreement:** the owner's request of 2026-12-25 and [the redesign plan](../art-direction/2026-12-25-interface-redesign.md), batch 1
- **Environment:** Linux cloud container, Electron under xvfb showing the Expo web server, the fake harness with scripted demo data, window 1440 by 900
- **Date:** 2026-12-25

## Claims

| # | Claim | Source | Verdict |
| --- | --- | --- | --- |
| C1 | An agent's reply has no box | plan, batch 1 | proven |
| C2 | The owner's message is a rounded bubble with a small tail corner, and Increased Contrast firms its outline | plan, review | proven |
| C3 | A panel's selected tab is underlined, not filled | plan, batch 1 | proven |
| C4 | The Comment button shows on hover, above the writer's line, and Copy stays on a reply | existing behavior | proven |
| C5 | States differ by shape, and a mark keeps its spoken name | plan, batch 1 | proven |
| C6 | Corners are rounder in every theme | plan, batch 1 | proven |
| C7 | The look reads well and it stays clear who wrote what | owner's request | awaiting human judgment |

## Evidence

The live checks are [live-checks.py](2026-12-25-redesign-foundations/live-checks.py); its own C1 to C8 are numbered apart from this table.

### C1 to C3, C5: the running app

- **Check:** `live-checks.py` (its C1, C2, C3, C6, C7, C8, of the eight it runs).
- **Shown able to fail:** before and after. On 805a71c its C1, C2, C3, C6 and C7 fail (boxed reply, 6px corners, filled tab, no SVG marks). For its C8, removing the Increased Contrast style in `messageBubble.tsx` makes it fail.
- **Result:** 8 PASS on the end state.
- **Reproduced:** by a fresh agent against the running end state, 8 PASS. It did not rerun the before and after, nor the mutations of the live checks.

### C4: what already worked

- **Check:** `live-checks.py` (its C4, C5).
- **Shown able to fail:** mutation. With no vertical padding on the reply the button overlaps the writer's line and its C4 fails; without the reply's actions its C5 fails.
- **Result:** pass.
- **Reproduced:** by a fresh agent, which found that the script did not test "on hover only"; the script now reads the button's opacity before and during the hover, and the same agent that wrote it reran it.

### C5, C6: unit tests

- **Check:** `node node_modules/vitest/vitest.mjs run apps/app/test/ui/stateMarkShapes.test.ts apps/app/test/foundation/themeStyle.test.ts apps/app/test/foundation/deriveTokens.test.ts`
- **Shown able to fail:** mutation in a separate worktree: Resting drawn as a ring, the old radii, and `isContrasted` always false make 5 of the 7 tests fail.
- **Result:** 8 passed.
- **Reproduced:** by a fresh agent (7 passed, and 5 failed on the mutation). It found that a filled ring would pass; a test now holds Resting filled and Fresh open, and fails on that mutation.

### C7: the look

![Before](2026-12-25-redesign-foundations/before.jpg)

![After](2026-12-25-redesign-foundations/after.jpg)

## Regressions

| Check | Command | Starting commit | End state |
| --- | --- | --- | --- |
| Tests | `bun run test` | not run in full | pass: 5650 passed, 64 skipped |
| Typecheck | `bun run typecheck` | not run | pass |
| Lint | `bun run check` | not run | pass, with 6 warnings in files this work does not touch |

## Not proven

- C7: only the owner can judge the look.
- Not run: Android, a packaged app, a real harness. The phone layout was seen in the browser at 400 wide; its quest header still overlaps, as before this work.
- The web tabs expose no selected state to assistive technology (`aria-selected` is absent). This work did not change that; the accessibility batch of the plan should.

## Reproduce

```sh
# Unit tests, typecheck, lint
bun install && bun run typecheck && bun run check && bun run test
# Live checks: start the app on the fake harness with demo data (see documentation/readme/recording/;
# its demo-harness.patch needs its two hunks re-applied by hand), with --remote-debugging-port=9377, then
python3 documentation/verification/2026-12-25-redesign-foundations/live-checks.py
```

## New files

`live-checks.py` and the two screenshots beside it.
