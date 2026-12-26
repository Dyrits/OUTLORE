# Proof: Reserves as cards, rows and one graph (CHG-1083)

- **Verdict:** proven, but for the look, which awaits the owner.
- **Work:** working tree on `16e8aec`, branch `iterate/redesign-reserves`.
- **Agreement:** the [redesign plan](../art-direction/2026-12-25-interface-redesign.md), batch 9, its Reserves mockups, and budget-control (Reserves usage page, Plan limits, Seeing budget use and consumption).
- **Environment:** Linux cloud container, Electron over the Expo web build with demo data, driven over CDP.
- **Date:** 2026-12-26

## Claims

| # | Claim | Source | Verdict |
| --- | --- | --- | --- |
| C1 | With the sidebar, the page shows the cost, the tokens without cache reads and the budgets within their limit as three cards; a narrow window shows the cost's card alone, with the tokens and counts under it | mockup, budget-control | proven |
| C2 | The global budget counts once whatever its limits, an account's budget once, at its tightest limit | review, budget-control | proven |
| C3 | Each plan limit window is a row with the share used; a passed reset reads unused; accounts that report none are named | mockup, budget-control | proven |
| C4 | A day chosen in the graph titles the cost card with that day | review | proven |
| C5 | A narrow window shows the plan limits and budgets before the graph | mockup | proven |
| C6 | The harnesses over the graph still narrow the page, and Tokens still draws the daily tokens | existing behaviour | proven |
| C7 | On a narrow window every breakdown tab is on screen, a row keeps its name, and turn records say when under the name | found on screen | proven |
| C8 | The Workshop's Reserves section has no page heading of its own | existing behaviour | proven |
| C9 | The look of the page | mockup | awaiting human judgment |

## Evidence

- **Tests:** `node node_modules/vitest/vitest.mjs run apps/app/test/usage`, 53 pass. They cover C1 to C6 and C8, and the time column of C7; the tabs and a row's name (C7) are covered by the live check alone.
- **Shown able to fail:** [mutations.py](2026-12-26-redesign-reserves/mutations.py), 17 mutations, each broken alone in a worktree with its own `bun install`, all caught.
- **Live:** [live-checks.py](2026-12-26-redesign-reserves/live-checks.py), 6 checks at 1440px and 360px, all pass (C1, C3, C5, C6, C7). On `16e8aec` four fail; the legend and Tokens checks pass there too, as that behaviour is kept. With the tabs not wrapping, the tab check fails.
- **Picture:** [page.jpg](2026-12-26-redesign-reserves/page.jpg), wide and phone. Its plan limits and account budget are **made up** in a copy of the sources made for the picture: the demo's harnesses report none.
- **Not seen live:** a plan bar or a budget from the host's own data, a passed reset, a custom range, turn records, and the Workshop's section.

## Regressions

| Check | Command | End state |
| --- | --- | --- |
| Full suite | `ELECTRON_RUN_AS_NODE=1 node_modules/.bin/electron node_modules/vitest/vitest.mjs run` | 736 files, 5835 tests pass; 5 files and 64 tests skipped (run before the last added test) |
| Types | `bun run typecheck` | pass |
| Lint | `bun run check` | baseline: 6 warnings, 1 info |
| Desktop build | `bun run build` in `apps/desktop` | pass |

## Review

One fresh reviewer, standards and specification. Fixed: the global budget counted once per limit; a chosen day under "30 days"; a bare percentage that could read as the share left; the phone's caption not saying "without cache reads"; decisions moved from the component to `usageAllowanceLabels.ts` and `usageLabels.ts`. Found on screen after the review, and fixed: the phone's breakdown tabs ran off the screen, a row's name was cut to nothing and the turn records left no room for the quest. The reviewer was not asked again.

## Reproduction

A second agent, with this record only, reran the tests (52 then), the 15 mutations of then (all caught), the 6 live checks, typecheck and lint, with the same results. It found three gaps, closed after and run by the author only: no test saw the budgets' place on a phone or Cost/Tokens, and the live tab check scrolled to the tab before measuring it, so it could not fail.

## After review

The check scripts changed after CodeRabbit's review: they exit nonzero when a check fails or a mutation is not caught, `mutations.py` refuses the main checkout and puts the source back when terminated. Rerun in a scratch worktree with its own `bun install`: 17 of 17 mutations caught. The live checks were not rerun.

### Product fixes from the same review

Starting point `fc3eee9`. Each claim comes from a CodeRabbit comment on PR 99.

| Claim | Check | Shown able to fail | Verdict |
| --- | --- | --- | --- |
| R1: a day split between harnesses is drawn as tall as its total; a 2px segment's extra height comes off the tallest | `usageScale.test.ts`, `usagePage.test.ts` (segment heights as rendered) | fails on `fc3eee9`; 2 mutations | proven |
| R2: turns that reported no token count read "Unavailable" on the card and in the phone's caption, not zero | `usagePage.test.ts` | fails on `fc3eee9`; 1 mutation | proven |
| R3: a plan window counts down and resets while the page stays open | `usagePage.test.ts` (fake timers) | fails on `fc3eee9`; 1 mutation | proven |
| R4: the turn record's date check holds in any time zone | `TZ=Pacific/Kiritimati` run of `apps/app/test/usage` | the old fixture fails there | proven |
| R5: choosing Tokens redraws the graph, not only its title | `usagePage.test.ts` (axis and bar labels) | 2 mutations; this behaviour did not change | proven |
| R6: `mutations.py` puts the source back when terminated during a write | the script terminated just after its first write | the old script left `usageAllowanceLabels.ts` mutated | proven |

`useMinuteNow` moved to `foundation/` unchanged, for the outpost tree and the plan limits.

- **Regressions**, on these changes applied to the top of the stack (`iterate/redesign-pictures`, where `usageChart.tsx` keeps batch 10's `aria-pressed`): full suite 5870 passed, 64 skipped; typecheck passes; `bun run check` at its baseline (6 warnings, 1 info); desktop build passes.
- **Reproduction:** `mutations.py`, 23 of 23 caught, and the termination check, rerun in a fresh worktree with its own `bun install`. No second agent reran them.
- **Not checked:** the running app. The new column heights and the "Unavailable" card were checked as rendered in tests, not looked at.
