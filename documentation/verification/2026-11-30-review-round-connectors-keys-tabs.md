# Proof: review round on the connector gaps, API key account fixes and phone tabs

- **Verdict:** not proven overall: every automated claim is proven, C7 and C8 await the owner's judgment or a live check.
- **Work:** `origin/main` (`bd0798ab`) .. `feat/connector-gaps-api-key-fixes` (merge tip `aaa921f6` plus the documentation edits of the wrap-up commit).
- **Agreement:** changelog entries CHG-0797 to CHG-0814 in `documentation/changelog/0.2.14-Pre-Alpha.md`, the connectors and provider accounts specifications, ADR 0029; the review findings STD-1 to STD-16 and SPC-01 to SPC-08 (two read-only reviews of 2026-11-30).
- **Environment:** macOS (Darwin 27.2.0), Node 26.13.1, Bun 1.4.4, Electron-run Vitest, a worktree at `.worktrees/connector-gaps-api-key-fixes`; no application window, no live provider, Vault or connector.
- **Date:** 2026-11-30

## Claims

| # | Claim | Source | Verdict |
| --- | --- | --- | --- |
| C1 | A failed tool listing marks Needs connecting and warns the thread; an unreachable one warns without marking; the Realm and Quest levels show it too | CHG-0798, SPC-02, SPC-04 | proven |
| C2 | GitLab installs at an instance address; sign-in, listing and calls use it; reinstalling at a new address opens the new URL | CHG-0800, SPC-03 | proven |
| C3 | Key accounts: no plan-limit probe, unreadable key fails the turn, replaced key restarts the process, truthful listing, per-account model label, whitespace key refused in the forms and the service | CHG-0805 to CHG-0811, SPC-01 | proven |
| C4 | A backup Companion takes over from an unreadable key (it hung before the CHG-0814 fix) | SPC-05, CHG-0814 | proven |
| C5 | The review's renames and extractions preserve behavior (no pool restart key derived from the key; one rule for the form's button and Enter) | STD-1 to STD-16, CHG-0813 | proven |
| C6 | The pane tab bar renders one tab per name, with icons, the selected one styled and, on touch, its name open | CHG-0797, SPC-06 | proven (structure only) |
| C7 | The tab bar's unfolding, scroll into view and look on a phone | CHG-0797 | awaiting human judgment |
| C8 | GitHub lists its tools after the session change; GitLab reaches `gitlab.hipay.org`; a real key account runs a turn | CHG-0799, CHG-0800, CHG-0775 | unproven (no token, no live host) |

## Evidence

### C1 to C4: the errands' own before/after and mutation evidence

- **Check:** `CI=1 bun run test packages/service/test/connectors packages/service/test/harness/claudeKeyAccounts.test.ts packages/service/test/work`.
- **Shown able to fail:** reported by the errands that wrote them: connectors batch, 12 tests red on the starting sources and 4 mutations failing the new tests (default address at sign-in, `readInstanceUrl` returning null, dropping `forget`, dropping the failed-listing check); key accounts, 9 tests red on `acd2bf23` and 8 mutations for the SPEC-07 tests; SPC-05's test red before the `turnRunner.ts` fix. See [the connector proof](2026-11-30-connector-gaps.md) and [the key account proof](2026-11-30-api-key-account-specification-fixes.md). Not rerun by me in this round.
- **Result:** pass in the full run below.
- **Reproduced:** by the full run on the integrated tip, not by an independent context.

### C5

- **Check:** the existing suites of the touched modules (`SPEC-03` restart test, `providerRules`, `companionPicker`, `connectorWords` tests) stay green after the refactors; `submittedNewKeyOf` has a test that the button and Enter cannot diverge.
- **Shown able to fail:** the shared form rule's test and the `PaneTabs` mutations (always unfolded, label removed, all tabs selected on touch, all selected on desktop) were reported failing by the errand.
- **Result:** pass.

### C6

- **Check:** `apps/app/test/conversation/paneTabs.test.ts` (6 tests, `renderToStaticMarkup`).
- **Limit:** static markup carries no accessibility state, so selection is checked by styling; the unfold animation and measured width are not exercised.

## Regressions

| Check | Command | Starting commit | End state |
| --- | --- | --- | --- |
| Biome | `bunx biome check .` | not run | pass (exit 0; 4 warnings, all `noImportantStyles` in `documentation/architecture-audit/*.html`, files this work did not touch) |
| Typecheck | `bun run typecheck` (7 workspaces) | not run | pass (exit 0) |
| Tests | `CI=1 bun run test packages/contracts packages/service apps/app` | not run | pass: 409 files passed, 4 skipped; 3,496 tests passed, 30 skipped; 229.9 s |

The `threads.test.ts` thread-limit tests were reported flaky under load by one errand (they fail on unmodified code too and pass alone); they passed in this run.

## Not proven

- C7: look at the icon bar on a phone or a narrow window (unfolding, icons for Missives, History and Quests, scroll with six tabs).
- C8: remove and reinstall GitLab with `https://gitlab.hipay.org` (an administrator must allow MCP access there), check that GitHub lists its tools, add a real key and send a turn.
- Open owner decisions: SPC-07 (the errand starter keeps the segmented tabs on a phone) and the wording a key account shows when it reads signed out.

## Reproduce

```sh
git checkout feat/connector-gaps-api-key-fixes
bun install --frozen-lockfile
bunx biome check .
bun run typecheck
CI=1 bun run test packages/contracts packages/service apps/app
```

## New files

None beyond this proof and the handoff.
