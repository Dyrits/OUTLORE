# Proof: the open review findings, fixed on top of `main`

The 120 findings left open on the repository's pull requests (1 to 34) were checked against the code at `ff4d77c4`: 76 were already addressed, 27 accepted, 6 adjusted, 8 declined and 3 are checks for the owner (the dispositions were shown to the owner in the project conversation). Before this work was published, the owner's own commits `ba1236f6` and `1e443006` (pull request 34, merged) fixed some of the same findings; this branch was rebased onto `origin/main` at `7e522c3a`, and where both made the same fix the owner's was kept.

- **Date:** 2026-12-09 (the browser harness is from 2026-12-08)
- **Starting commit:** `ff4d77c4`, rebased onto `origin/main` `7e522c3a`
- **End state:** the branch head before this record, `ef63057a`
- **Agreement:** CHG-0993 to CHG-0998; CHG-1001 for the review of the pull request, added on top of `327ca7ed` ([its section](#review-of-the-pull-request-2026-12-09-and-2026-12-10))
- **Overall verdict:** **not proven live.** Every claim below was run in this checkout after the rebase; nothing was seen on the running desktop or Android app, with a screen reader, on two computers, or with a real Claude Code process.

## Claims

| | Claim | Verdict |
| --- | --- | --- |
| C1 | The workspace typechecks, lints and tests, and the web and Android bundles build | proven, run after the rebase |
| C2 | A watch link no longer closes the pairing's full connection, and still shows as a connected device | proven by tests; two real windows not run |
| C3 | Stop and every other halt end the thread's background work; a process that exits by itself abandons it; a quest stays Waiting under a reported errand that still runs a command | proven by tests; a real Claude Code process not run |
| C4 | A quest's answer is posted when a reporting errand ends last; a restart gives back the answers that cut-off turns had read; a store migrated by a newer release is refused | proven by tests |
| C5 | A notch that straddles two columns takes the press instead of the resize strip | proven in Chromium at a gap of 0 and of 8, with a negative control on the old code (2026-12-08) |
| C6 | The focus stays in the quest column while a conversation loads; a comment on an errand brings the quest's box into view; an archived errand is not reopened | proven by tests |
| C7 | Raise budget opens the editor, the phone's Back closes it, and a channel card's buttons are off while the link is down | proven by tests and by 10 checks in Chromium |
| C8 | The sidebar's menus move with the arrow keys, and the phone's chooser is a dialog that keeps the focus | proven by tests and by 5 and 16 checks in Chromium |
| C9 | A preset renamed with Save as new pending keeps no stray draft; the phone reports a failed write | proven by tests |
| C10 | A touched source file past 256 lines did not grow | **not met for three files**, which are debt (below); the other touched files past 256 lines each shrank or stayed |
| C11 | The proof scripts and task commands the review named are correct | proven by running them |
| C12 | The owner's own review fixes (ring color, release probe, recount) still hold with this work on top | proven by the full suite and the mutation scripts |

## Evidence

Run from the repository root of this checkout, after the rebase.

### C1

```bash
bunx biome check .
```

Exit 0; 6 warnings and 1 info, none in files this work added.

```bash
bun run typecheck
```

All 7 workspaces exit 0.

```bash
bun run test
```

639 files and 5,339 tests passed; 4 files and 28 tests skipped.

```bash
(cd apps/app && out=$(mktemp -d) && bun x --no-install expo export --platform web --output-dir "$out/web" && bun x --no-install expo export --platform android --output-dir "$out/android")
```

Both exit 0.

### C5, C7, C8: in Chromium

[`2026-12-08-review-feedback/`](2026-12-08-review-feedback/) holds four pages that draw the real components with react-native-web, and a driver that sends real key and mouse input to them in a hidden window.

```bash
out=$(mktemp -d)
for spec in "notch 1000 600" "cards 900 800" "menus 600 600" "chooser 390 800"; do
  set -- $spec
  bun documentation/verification/2026-12-08-review-feedback/build.ts . "$out" "$1"
  env -u ELECTRON_RUN_AS_NODE node_modules/.bin/electron documentation/verification/2026-12-08-review-feedback/drive.cjs "$out" "$1" "$2" "$3"
done
```

After the rebase: notch 12 checks, cards 10, menus 5, chooser 16, all PASS (`failures: 0`). On 2026-12-08 the notch page was also run against the code before the fix, where the pointer over the seam hit the strip and not the notch, so the check can fail.

### Mutations: shown able to fail

Each script breaks one thing at a time, runs the test that should notice and puts the file back. Every mutation made its test fail after the rebase:

```bash
python3 -I documentation/verification/2026-12-08-added-themes/mutate.py .
python3 -I documentation/verification/2026-12-08-dot-and-crests/mutate.py .
python3 -I documentation/verification/2026-12-08-host-dots/mutate.py .
python3 -I documentation/verification/2026-12-08-themes-and-crests/mutate.py .
python3 -I documentation/verification/2026-12-08-theme-gallery/mutate.py . "$(mktemp -d)"
git worktree add --detach .worktrees/row-anatomy-mutations HEAD && (
  (cd .worktrees/row-anatomy-mutations && sh ../../.agents/worktree-setup.sh ../..) &&
    python3 -I documentation/verification/2026-12-08-row-anatomy/mutate.py .worktrees/row-anatomy-mutations
  status=$?
  git worktree remove --force .worktrees/row-anatomy-mutations
  exit "$status"
)
```

The added-themes script had one mutation that no longer failed anything (a faint accent: the ring has its own readable color since `ba1236f6`); it now makes Deep Night's label unreadable on its accent, which the readability test catches. The theme-gallery script's last case, "a press chooses nothing", is a browser check and prints what it saw (nothing sent) rather than failing a test.

## Review of the pull request (2026-12-09 and 2026-12-10)

CodeRabbit raised seven line findings, one nitpick and three architecture findings on pull request 36. The line findings and the nitpick were fixed twice, apart: in `fb1c6fb0`, and in `196cec6b`, `ac2e4c5f` and `c40b813e`, which the owner pushed and which also fix architecture finding A. The two were merged, keeping the pushed code where both fixed the same thing.

| | Finding | Fixed by | Test |
| --- | --- | --- | --- |
| F1 | A Stop between a turn's end and its record left the process running | `harness/harnessProcesses.ts`: a retired process closes unless a turn runs on it, and is never reused | `harnessProcessesRetirement.test.ts` |
| F2 | The answer stayed unposted when an errand that had reported ended its background work | `work/turns.ts`: any later turn of a reported errand checks the quest again; `work/backgroundWork.ts`: so does a clean end of background work | `questAnswersBackground.test.ts`, `questAnswersWake.test.ts` |
| F3 | A process that died during a successful turn stayed registered for its hold | `harness/harnessProcesses.ts` | `harnessProcessesRetirement.test.ts` |
| F4 | A deferred composer focus stole typing from another control | `conversation/useComments.ts`: a later focus cancels it | `questComposerReveal.test.ts`, the `composer` page in Chromium |
| F5 | A second comment dropped the focus the first asked for | `shell/columns/useQuestComposerReveal.ts` | `questComposerReveal.test.ts` |
| F6 | A preset named like a lock lost its draft | `editors/presetSession.ts`: the draft's key is apart from the lock's, for the current companion too | `presetSessionAddLock.test.ts`, `presetSaveAsSource.test.ts` |
| F7 | The export command changed the shell's folder | this record, in a subshell | read |
| Nitpick | The budget check did not read the request sent | `cards.drive.cjs` checks `ReadBudget` for mission `m-1` | run |
| A | A Stop whose write fails had already ended the background work | `work/commands.ts`: the process is retired after the commit | `backgroundWork.test.ts`, a rollback case |
| C | Nothing limits the watch links one paired device holds | **not fixed** | none |

Results on the merged tree: Biome exit 0 (the same 6 warnings and 1 info); typecheck 7 of 7; `bun run test` 645 files and 5,353 tests passed, 4 files and 28 tests skipped; web and Android bundles export; in Chromium, notch 12, cards 11, menus 5, chooser 16 and composer 4 checks, all PASS. The composer page is new:

```bash
out=$(mktemp -d)
bun documentation/verification/2026-12-08-review-feedback/build.ts . "$out" composer
env -u ELECTRON_RUN_AS_NODE node_modules/.bin/electron documentation/verification/2026-12-08-review-feedback/drive.cjs "$out" composer 600 600
```

Shown able to fail: the tests of `fb1c6fb0` failed before its fixes, and the composer page fails on the code before them. The tests of the pushed commits had not been run against the code without their fixes when the two were merged.

### Review of the merged fixes (2026-12-10)

A fresh-context reviewer read the merged fixes and broke them one at a time, and CodeRabbit reviewed the pushed commits. Both found that the new check of a quest's answer, run when background work ends, ignored how the quest's turn had ended: an interrupted turn's reply was posted as the answer, and so was an older reply after a failed turn. `work/questAnswers.ts` now posts only when the quest's own latest turn completed. The two cases are in `questAnswersBackground.test.ts`; both failed before the fix. It is CHG-1002, made after pull request 36 was merged. On `main` at `36cb8e17` with the fix, the results are in the next paragraph.

Results there: Biome exit 0 (the same 6 warnings and 1 info); typecheck 7 of 7; `bun run test` 646 files and 5,358 tests passed, 4 files and 28 tests skipped. With `main`'s `questAnswers.ts` put back, the two new tests fail. The bundles and browser pages were not run again: no app file changed.

Found and not fixed:

- Architecture finding C: the host keeps any number of watch links for one paired device (`remote/presence.ts`), and a relay room takes 8 clients from all devices together (`relay/src/roomFrames.ts`, `roomCore.ts`), so one device can fill it and every other connection is closed as "room full". A limit is the owner's choice. Recommended: at most 2 watch links per paired device, refusing the new one (closing the oldest would make two windows replace each other). One device then holds at most 3 of the 8 slots; the cap does not bound the room, so three such devices still fill it, and a third window of one device gets no dot.
- A command that ends while a Stop is being saved can leave the stopped quest Failed (reproduced by the reviewer with a slowed Stop).
- When background work ends, the answer can be posted before the wake turn is admitted, with the reply from before the wake (reasoned from the code; the stand-in's wake won every run).
- Archiving a reported errand whose command still runs can leave its parent quest Waiting (CodeRabbit; not checked).
- A harness change still retires a process before its change is saved, as architecture finding A described for Stop.
- A save lock and a preset of the same name still share a key, and a preset named `__proto__` is not locked.
- The process's retired entry is never reused and a rename leaves the new-preset lock alone: no test fails without either.

Limits: the stand-in Claude Code cannot call a tool, so `questAnswersWake.test.ts` writes the errand's report as `report_result` records it.

## Regressions

The tests that cover the ring (`themeReadability.test.ts`, no faint active ring in any theme), the release probe (`watchHello.test.ts`) and the recount (`realmWatch.test.ts`) are the owner's and passed unchanged with this work on top.

## Not proven

- Anything on the running desktop or Android app, a screen reader, two real windows or two computers, or a real Claude Code process.
- The three checks left to the owner by the review: Android's cross-host Realm pick (18#4768258995), the Quick open focus return (18#4768259064), and the arrow keys then Enter in the Quick open list (18#4769848057).
- Android cannot tell a pure disk-write failure from `expo-secure-store` 58.0.3, so only a write that throws is reported.
- Read in the code and not reproduced: removing a connector erases its Vault entry before marking it forgotten (`packages/service/src/work/connectorHandlers.ts:51-56`). It is not in the approved plan and not fixed.
- Size-rule debt: three files grew past 256 lines (the hard limit of 512 is not reached): `packages/service/src/harness/harnessProcesses.ts` 282 to 288 (the exit handler), `apps/app/test/editors/presetSession.test.ts` 318 to 386 and `packages/service/test/work/questAnswers.test.ts` 245 to 297 (new cases). Splitting them is a follow-up.
- Behaviour the owner accepted on 2026-12-09: every halt ends background work, and each window's watch link coexists with the others.

## Reproduce

Check out the branch and run the commands under Evidence in order. The mutation scripts change tracked files and restore them; run them on a clean tree.
