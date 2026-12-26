# Verification: a quest's header in a narrow column (CHG-1073)

Verdict: proven, but for the look, which awaits the owner. Starting commit: `5a03165`.

Found while checking batch 7: in a column near 370 points wide, the header's state lay over **Done** and the title was gone.

| # | Claim | Verdict |
| --- | --- | --- |
| C1 | In a column from 340 to 475 points the title shows and nothing overlaps | proven |
| C2 | Under 520 points the state is its mark and Done its checkbox, both still named for assistive technology; wider, both keep their words | proven |
| C3 | The look in the narrowest column, where the title is cut to a few letters | awaiting human judgment |

## Evidence

- **Live**, desktop app with demo data: [live-check.py](2026-12-25-redesign-narrow-header/live-check.py) at six window widths. End state: 6 of 6 pass, title 47 to 182 points, no overlap, no page error. On `5a03165`: 6 of 6 fail (title 0 and state up to 25 points over Done in the columns of 340 to 375; words kept in the others). [Pictures of the end state](2026-12-25-redesign-narrow-header/after.jpg).
- **Tests**: `questHeadingRules.test.ts` and `threadPaneHeader.test.ts`; [6 mutations](2026-12-25-redesign-narrow-header/mutations.py) in a scratch worktree, all caught.
- **Regressions**: app tests 321 files, 2443 passed, 4 skipped; `bun run typecheck` passes; `bun run check` at its baseline (6 warnings, 1 info); desktop build passes. The Electron suite for the service was not rerun: only `apps/app` changed.

## Reproduction

Not reproduced by a second agent: the change is small, and the author ran every command above once.
