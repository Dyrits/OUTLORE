# Update fixes: review findings (2026-12-04)

Outcome (2026-12-04): applied on `iterate/update-fixes` in commit `22413c9f` (CHG-0972, CHG-0973); M-05 and M-11 were not taken. What follows is the record as it was handed over.

Branch `iterate/update-fixes`, range `4d1bf6b4..55998e63` (records CHG-0970 and CHG-0971), worktree `.worktrees/rework-realm-ui-live-dev-server-9afa0e94`.

Two independent read-only reviews ran on 2026-12-04. The standards review (thread "Review update fixes: standards", 9588fb37-4577-4549-8f65-a1022e7a1b36) checked the code against the repository's conventions; the behavior review (thread "Review update fixes: behavior", ad872cb7-eb57-444d-bbf0-fb61489308fa) checked the changes against what the owner agreed. Neither changed anything; neither found a blocker.

## What the fixing errand should do

- Fix: S-01 to S-06 (documented violations), M-01 and M-02 (medium smells), U-B1, U-B2 and U-B3 (behavior).
- Your call: M-03 to M-12 (low smells; take only small, clear wins; skip M-11).
- Leave alone: the tag rule that refuses `0.3.1` after `0.3.1-Experimental` ("not raised"); it follows the owner's wording and the behavior review proposed no change to it.
- Keep typecheck, tests and lint green; commit on `iterate/update-fixes` with the attribution line; report what was fixed and what was skipped, with reasons.
- Work only in your worktree; never open real or "Outlore Dev" user data; push nothing.

## Standards review

Passed with no action: commit attribution lines; CHG-0970/0971 numbering with no collision; no `switch`, `any`, non-null assertion, `vi.mock` or `TODO` added; hook-style files follow the `fooStyles.ts` precedent; exported items have docs; `check-release.ts` and `releaseCheck.ts` import only `releaseChoice.ts` and `objects.ts`, which import no packages (that is why the release job can run them without `bun install`).

### S-01 (medium, conventions "Size") — four test files grew past the soft limit

| File | Before | After |
| --- | ---: | ---: |
| `apps/app/test/foundation/androidUpdates/controller.test.ts` | 273 | 390 |
| `apps/desktop/test/updates/controller.test.ts` | 204 | 327 |
| `apps/desktop/test/updates/macUpdater.test.ts` | 176 | 297 |
| `packages/service/test/update/hostUpdate.test.ts` | 299 | 323 |

`.github/workflows/package.yml` (320 → 342) has no YAML split rule; leave it. Source files are fine (`androidUpdates/controller.ts` went 256 → 254; `desktop/src/updates/controller.ts` is 170).

Change: put each new block into its own file next to the old one — `androidUpdates/replacingWaitingUpdate.test.ts` and `androidUpdates/returnCheck.test.ts`; `updates/returnToApp.test.ts` and `updates/waitingUpdate.test.ts`; `updates/macUpdaterWaiting.test.ts`, which also takes `changingGithub` and `waitingUpdater`; and `hostUpdateNewer.test.ts` for the service.

### S-02 (low, conventions "Tests") — several tests check more than one behavior

Titles of the form "X, and Y" in `releaseCheck.test.ts`, `libraryUpdater.test.ts` and both `controller.test.ts` files; `describe("the release workflow")` names a thing, not an activity. Split each into two tests with one title each, so a failing title names the broken behavior; rename that describe to "publishing a release".

### S-03 (low, conventions "Naming") — test doubles without "fake"/"stand-in" in the name

`macUpdater.test.ts` uses `changingGithub`. The `waitingUpdater` and `nothing` helpers in the desktop tests also do not say what they are, though `nothing` is only an answer script. Rename to `standInGithub`, `standInChoice`/`nothingNewer`; `waitingUpdater` is fine because it builds the real updater.

### S-04 (low, conventions "Errors") — `check-release.ts` ends in a bare top-level await

A throw from `listOf` ("GitHub's release list could not be read") or from `readFolder` becomes an uncaught rejection with a stack trace; the sibling `check-update.ts` ends in `.catch(error => { console.error(error.message); process.exitCode = 1; })`. The script does fail closed, because bun exits non-zero.

Change: wrap as `refusalsOf(...).catch((error: Error) => [error.message])` before the print loop, so the reason also appears as `::error::` on the run's summary page.

### S-05 (low, conventions "Types and absence") — optional `newerFailure?`/`newerNote?`

The new optional fields on `UpdateStatus` `Ready` (`apps/app/src/foundation/updateState.ts`) should be `string | null`, like `Idle.note` in the same union. They are read as `!== undefined` in `updateText.ts`, `updatesCard.tsx`, `noticeRules.ts`, `updateModal.tsx`; removed in `releaseStatus.ts` `readyAgainOf` through a rest-destructure with `_failure`/`_note` throwaway names; the desktop controller builds `{ _tag: "Ready", ...kept, newerFailure }`.

Change: declare `newerFailure: string | null` and `newerNote: string | null`; `readyAgainOf` becomes `({ ...waiting, ...newer })` with both fields reset to null by default; the `!== undefined` checks become `!== null`. Touches the controller tests, `updateText.test.ts`, `noticeRules.test.ts` and the desktop controller, and removes the unused-name destructure.

### S-06 (low, conventions "Layout") — import through the folder

`macUpdater.ts` imports `compareVersions` and `parseVersion` straight from `packages/contracts/src/releaseChoice.ts`; `apps/desktop/src/updates/versions.ts` already re-exports these two for the folder. Import from `./versions.ts`. (M-01 may make the line go away.)

### M-01 (medium, duplicated code) — "is A newer than B" written three times

`isNewerRelease` in `androidUpdates/releaseStatus.ts`; `isNewerThanHeld` in `macUpdater.ts`; the `compareVersions` logic in `releaseCheck.ts` `tagRefusalsOf`. The first two are the same parse, null-check, compare lines.

Change: add `isNewerVersion(candidate: string, than: string): boolean` to `packages/contracts/src/releaseChoice.ts` (next to `compareVersions`, `parseVersion`), export it, and delete the two local copies; `macUpdater.ts` then needs `held === null ||` only.

### M-02 (medium, repeated switch) — the status set that allows a look, in four places

`androidUpdates/controller.ts` `check()` (`canCheck`); `updateText.ts` `canCheckNow`; `desktop/src/updates/controller.ts` `check()`; `hostUpdate.ts` `isCheckedFirst`, plus the `Idle || Ready` test in the status view. The first two are identical except for `isEnabled`.

Change: export one `canLookPast(status)` from `apps/app/src/foundation/updateState.ts` and use it in the first three; keep `isCheckedFirst` in the service (it takes the service's `UpdaterStatus`).

### M-03 (low) — duplicated wording

"The last look for a newer release failed: …" is written in `updateText.ts` and in `updateModal.tsx`, and the text-picking logic lives in the component. Add `newerLookTextOf(status)` to `updateText.ts` (returns the failure or note sentence or null), use it in `statusTextOf` and render it in `updateModal.tsx` with `local.error` or `local.body` by whether it is a failure; add a test in `updateText.test.ts`.

### M-04 (low) — feature split across component and rule module

`updateNotice.tsx` hand-handles the "release mismatch + phone + Failed" case above `updateNoticeOf`; `noticeRules.ts` then has to return `nothing` for that same combination only because the component got there first (`hasReleaseMismatch && !isPhone` and `Failed && hasReleaseMismatch` branches).

Change: add a third view, e.g. `{ failure: null, mismatch: { pageUrl } }`, to `updateNoticeOf`, and have the component only draw the three cases; test it in `noticeRules.test.ts`.

### M-05 (low) — `UpdateFailureModal` repeats `UpdateModal`'s frame

Both build the same `Modal` / backdrop `Pressable` / `menu` / `footer` / error text, and the `act = request.catch(setError(messageOf))` line. Extract `UpdateDialog({ title, onClose, children })` and a `useAct` helper in `updates/`. Skip if a third dialog is not coming: today it is two copies of about 20 lines.

### M-06 (low) — mysterious name and sentinel

Desktop `UpdateController.checkIfDue`: `Math.max(lastCheckedAt ?? 0, quietSince ?? 0)` then `looked === 0 ? null : looked`. A real value of 0 is turned into null by accident, and `quietSince` reads as a time but is "the moment of the earlier failed swap".

Change: keep a single field `lastLookAt: number | null`, set it from settings in the constructor, to `options.now()` when `earlierFailure` is set, and on each finished check; then `isReturnCheckDue(this.lastLookAt, now)`.

### M-07 (low) — mysterious name

`isCheckedFirst` in `hostUpdate.ts` names when the first step runs, not what the status is. Rename to `shouldLookBeforeInstalling`. Rename the `ReadyUpdate`-held variable `held` in `libraryUpdater.ts` and `macUpdater.ts` to `waitingUpdate` so it matches the new `waiting()` method.

### M-08 (low) — message chain through a type

`keep(waiting, newer: Parameters<typeof readyAgainOf>[1])` and `ReturnType<typeof createReleaseReader>` in `androidUpdates/controller.ts`.

Change: export `NewerLookNote = { newerFailure?: string; newerNote?: string }` (or the null form from S-05) and a `ReleaseReader` type, and use them instead of the derived types. The `this.settings.isEnabled ? { newerFailure: … } : {}` ternary appears twice; extract `newerFailureOf(reason)`.

### M-09 (low) — installer names spelled in four places

`electron-builder.yml` (`artifactName` template), the workflow's Android job name, `releaseCheck.ts` `installerNamesOf`, and the apps' `chooseReleaseFor` lambdas. The proof says the names were read from electron-builder's code and not compared with a published release; a rename of the template would make every release refuse itself, after the builds.

Change: add one test that expands `artifactName` from `apps/desktop/electron-builder.yml` for the four desktop targets and compares it with `installerNamesOf`.

### M-10 (low) — unused export and duplicated constant

`returnCheckMilliseconds` in `packages/contracts/src/appUpdateSettings.ts` is exported through `export *` but used nowhere else; the tests re-write `30 * 60 * 1000` as `halfAnHour`. The six-hour interval is still declared twice (`checkIntervalMilliseconds` in the app and in the desktop).

Change: either use `returnCheckMilliseconds` in the three tests, or stop exporting it. Optional: move the six-hour interval next to it in contracts.

### M-11 (low) — data clump

`refusalsOf([command, tag, first, second])` in `check-release.ts`: the names `first` and `second` mean different files per command, with `!== undefined` checks repeated. Parse `process.argv` into a tagged object per command and let one function per command take it. Not worth doing unless a fourth command is added — skip.

### M-12 (low) — hidden coupling guarded only by a manual proof

The release job runs `bun apps/desktop/scripts/check-release.ts` with no `bun install`; it works because `releaseChoice.ts` and `objects.ts` import no packages today, and `publish-step.py` (a proof script, not a test) is the only thing that would notice a new import.

Change: add a one-line test that reads the import lines of those two files and fails on a bare-package import, and a comment above the import in `check-release.ts` naming the constraint.

## Behavior review

Verified read-only, no action needed: a real `0.3.1-Experimental` tag run passes the new checks (29 published releases, all 30 tag refs returned in one page, real asset names and `latest.yml` shapes match; the publish-step stand-in refuses renamed-shape, already-published, number-not-raised and leftover-draft scenarios before publication with clear `::error::` reasons); no replaced waiting download can be installed half-written, unverified or older (macOS swaps only after a full download and SHA-512 match; the phone sets Ready only after the module's hash check; electron-updater validates its cache); the checks cannot hammer GitHub (each look is one release-list request; the host's armed loop polls local state every 2 s, not GitHub); the nine changed test files (114 tests) pass with the tree unchanged; all five agreed points land.

### U-B1 (medium) — the phone's replacement download can delete the APK under an open Android install confirmation

Files: `apps/app/src/foundation/androidUpdates/controller.ts` (run 137-147, install 124-135, guard 213-218) with `apps/app/modules/outlore-installer/android/src/main/java/app/outlore/installer/OutloreInstallerModule.kt` (download, lines 84-91).

`install()` resolves as soon as the module starts Android's confirmation intent (Kotlin 149-161: `startActivity` then return), so an install is "in flight" while the dialog is open with no state change. The new look-past-a-waiting-update flow captures `waiting.installsBefore` at the start of the look (controller.ts 141); an install asked before the look began has already incremented `installs`, so the guard at 215 (`this.installs !== waiting.installsBefore`) passes and the replacement download runs. The module then empties the whole updates folder before downloading (Kotlin 89-90, before any network use of the new file), deleting the APK the open confirmation points at.

Sequence: 0.1.9 waiting → owner presses **Install update** → Android's dialog opens → the 6-hour tick or **Check now** starts a look → 0.1.10 found, unmetered → guard passes → folder emptied → the owner's confirm fails with Android's own error, which Outlore never shows (`install()` already resolved). The guard's stated intent ("a replacement download never starts under one", `controllerTypes.ts`) is not delivered for this ordering. New in this range: before CHG-0970 no look could start while an update waited, so the race did not exist.

Change: in `OutloreInstallerModule.download`, drop the pre-download `updatesDirectory.listFiles()?.forEach { it.delete() }` (a partial is already namespaced as `$fileName.part` and deleted on failure, Kotlin 91/132) and instead delete the other files only after `partial.renameTo(target)` succeeds; the controller needs no change. Amend the spec sentence "Android's download then removes it" (app-updates, The Android app) to "a completed replacement download then removes it". Add a controller test whose fake installer empties the folder at download start, asserting the waiting file survives while an install confirmation is open; put it in the new split file from S-01 (`replacingWaitingUpdate.test.ts`) so `controller.test.ts` does not grow again; adapt the assertion to what the controller can actually observe if the folder is the module's business, and cover the Kotlin change with whatever native test path exists.

Effect: an Android confirmation already shown stays valid until the owner answers it; the silent confirm-failure path disappears; the waiting APK stays installable for slightly longer than the spec's current wording allows — strictly safer.

### U-B2 (low) — metered refusal during a replacement look keeps the waiting update with no note

Files: `apps/app/src/foundation/androidUpdates/controller.ts` (replace 177-180 vs fetchApk catch 235-244); `OutloreInstallerModule.kt` 49-53 vs 84-87.

`replace()` sets the "downloads once the phone is on Wi-Fi" note only when the controller's own `isNetworkMetered()` (`isActiveNetworkMetered`) says metered. The module's `download` gates on `NET_CAPABILITY_NOT_METERED`; the two checks disagree on some networks (VPN, captive-portal, or user-marked cases), so `replace` can proceed and the module then throws `ERR_METERED` before touching any file. The catch branch does `keep(waiting, {})` for a metered error (controller.ts 239) — no `newerNote`, no `newerFailure`, and no "Download anyway" either (status is Ready, not Available). The owner is told nothing about the newer release, where the spec says the Updates section names it and says it waits for Wi-Fi.

Change: in the catch, when `isMeteredError && waiting !== null`, set the same `newerNote` text `replace()` uses. Effect: the spec's mobile-data rule also holds when the two metered checks disagree; no other path changes.

### U-B3 (low) — the tag check ignores draft releases created without a tag ref

Files: `apps/desktop/scripts/releaseCheck.ts` (`tagRefusalsOf`, lines 64-70) and `.github/workflows/package.yml` (release-list/matching-refs calls, 41-42 and 275-277).

`published = releases.filter(r => !r.isDraft)` (line 64) and `taken` from tags plus published (line 70). A draft created on GitHub's web UI with a new tag name does not create the tag ref until it is published, so its number is invisible to the check; a lower-numbered release could be tagged, built and published first, and the web-UI draft published afterwards would break "every release takes a higher number than every release and version tag before it" with no refusal. Workflow-created drafts are safe (their `--verify-tag` tag exists and is already counted via matching-refs).

Change: in `tagRefusalsOf`, also count draft releases whose `tagName` differs from the tag being released (a same-tag draft stays a resumable run). Effect: the never-lowered guarantee holds for every release GitHub's list shows; manual web-UI publishing remains outside the workflow's power, as the spec already records.

### U-B4 (informational — no change)

Confirmed from electron-updater's own code (6.8.11 `out/providers/GitHubProvider.js` 51-90, `out/AppUpdater.js` 218) that Windows/Linux builds on a Pre-Alpha number are never offered Experimental releases: for a current version whose channel is "Pre-Alpha", `shouldFetchVersion` is false and an "Experimental" entry is `isCustomChannel`, so the entry loop never selects it; `allowPrerelease` is set from the app's own version, so the channel rule matches the spec. Any Windows or Linux install still on a 0.2.x-Pre-Alpha number cannot self-update into the 0.3.1-Experimental line; it needs one manual install. Pre-existing library behavior, already recorded (README, backlog "Windows and Linux updates follow only the installed release's word", work-in-progress). The deferred decision stands.
