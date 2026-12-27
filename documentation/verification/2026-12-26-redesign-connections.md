# Proof: Providers, Connectors and Remote access in the new layout (CHG-1080)

- **Verdict:** proven, with appearance awaiting the owner's eye
- **Work:** working tree on cb9a524 (branch iterate/redesign-connections)
- **Agreement:** the mockups WorkshopProviders, WorkshopConnectors and WorkshopRemote the owner approved on 2026-12-25; documentation/art-direction/2026-12-25-interface-redesign.md, batch 8; the provider-accounts, connectors and device-pairing specifications
- **Environment:** Linux cloud container, Bun, Vitest through the repository's Electron; the demo app (Expo web in Electron, fake harnesses) driven over CDP
- **Date:** 2026-12-26

## Claims

| # | Claim | Verdict |
| --- | --- | --- |
| C1 | A provider's card says it is ready and at which version, and Update and Add account work from it | proven |
| C2 | Rename is in an account's menu, and its field takes the focus | proven |
| C3 | Connectors are tiles that a search narrows; a tile opens its page, and going back keeps the search | proven |
| C4 | The Vault, the Borderlands and Code Mode stay reachable with the tiles | proven |
| C5 | Remote access says what its two switches allow, and shows paired devices, then relay, then hosts | proven |
| C6 | On a phone an account's badge and menu stay on its line | proven |
| C7 | Adding accounts and keys, renaming, pairing, disconnecting and the switches still send their requests | proven |
| C8 | The pages look like the mockups (`pages.jpg`) | awaiting human judgment |

## Evidence

### C1 to C6

- **Check:** `live-checks.py` against the demo app (8 checks); `test/settings/harnessCards.test.ts`, `test/settings/connectorsSection.test.ts`, `test/connectors/connectorTiles.test.ts`
- **Shown able to fail:** the live checks give 0 of 8 on cb9a524; `mutations.py` catches 7 of 7
- **Result:** 8 of 8 pass

### C7

- **Check:** `test/settings/settingsActions.test.ts`, `settingsAfterSave.test.ts`
- **Shown able to fail:** mutations "Add account opens nothing" and "Rename left out of the menu"; the other assertions are those these files already held
- **Result:** pass

## Regressions

| Check | Command | Starting commit | End state |
| --- | --- | --- | --- |
| Tests | `ELECTRON_RUN_AS_NODE=1 node_modules/.bin/electron node_modules/vitest/vitest.mjs run` | not run | pass: 731 files, 5806 tests (5 files, 64 tests skipped) |
| Typecheck | `bun run typecheck` | not run | pass |
| Lint | `bun run check` | 6 warnings, 1 info | 6 warnings, 1 info |
| Build | `cd apps/desktop && bun run build` | not run | pass |

## Not proven

Where things sit on a page (buttons at a card's head, switches first) is judged from `pages.jpg`, not asserted. Request payloads of the Remote access switches are counted, not compared; that code is unchanged.

C8 needs the owner. The demo has no paired device and no installed connector, so a device row and an installed connector's page are checked by tests only. Focus after Rename depends on the menu closing within 80 ms; it was checked in Electron, not in a phone's app.

## Reproduce

```sh
node node_modules/vitest/vitest.mjs run apps/app/test/settings apps/app/test/connectors
python3 documentation/verification/2026-12-26-redesign-connections/mutations.py
bun run typecheck && bun run check
# With the demo app open and its debugger on port 9377:
python3 documentation/verification/2026-12-26-redesign-connections/live-checks.py
```

## Reproduction

A fresh subagent reran the commands: tests, 7 of 7 mutations, typecheck and lint matched, and the tree was unchanged. Its live checks gave 0 of 8 because the demo still served cb9a524 after the before-run (sources restored without a restart); after a restart on the work's sources the checks were rerun here and gave 8 of 8. It also found that no test sent an API key account or pressed Update; two tests were added.

## New files

`apps/app/test/settings/harnessCards.test.ts`, `apps/app/test/settings/connectorsSection.test.ts`, `apps/app/test/connectors/connectorTiles.test.ts`, and the folder `documentation/verification/2026-12-26-redesign-connections/`.

## After the pull request's review

CodeRabbit's findings on pull request 96, addressed on 2026-12-26:

- A card now holds the one new-account request and closes only the form that sent it. Two tests in `harnessCards.test.ts` fail on the earlier code and pass now.
- The notice says the other harnesses are "not ready": an installed one with an unsupported version is among them.
- Both scripts exit nonzero on a failure, and `mutations.py` refuses to run in a main checkout, since it rewrites source files.

In a fresh worktree of this state with its own `bun install`, the settings and connectors tests pass (138) and the mutations are 7 of 7 caught. The live checks were not rerun, and only a test observes the new guard, not the running app.
