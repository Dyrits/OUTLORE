# Handoff: Retry runs a failed turn that no message started

Supersedes: none
Workspace: OUTLORE repository, branch `fix/retry-failed-wake`

To resume: read this whole file first. Treat every claim in State not marked verified as unverified, and check it against the Sources. Read the superseded handoff only when something here cannot be resolved from this file and its Sources. Confirm what was in flight and what you will do next with the user before starting. Never edit this file: a later state goes into a new handoff.

## Goal

Pressing Retry after choosing another Companion must relaunch a Failed thread even when the failed turn was one no message of the owner started (Claude Code waking itself after a background command, here ending at the 5-hour plan limit). Done means the owner's real thread relaunches and the note Retry writes reads well in the conversation.

## State

- Commit `Run a failed turn that no message started when Retry is pressed` (`d497a811`, CHG-0812) is on `fix/retry-failed-wake`, branched from `origin/main` at `bd0798ab`. Verified: committed with `--no-verify`, for the reason under Decisions.
- `retryThread` in `packages/service/src/work/threadRecovery.ts` now writes a note ("Retry: the last turn failed before it finished (reason). Carry on from where the conversation stands.") through `insertSuggestedMessage` when no message is pending delivery, so the turn has something to run on the thread's current runner. Verified: read.
- New test `packages/service/test/harness/claudeRetryWake.test.ts`; `STAND_IN_WAKE_ERROR` was added to `test/fixtures/stand-in-claude.mjs` and to the controls cleared in `test/fixtures/standIns.ts`. Verified: the test passes (1 test), fails without the change to `threadRecovery.ts` (the thread stays Failed), and its `suggested_messages` assertion fails under a mutation that drops the insert in `src/work/messageProvenance.ts`.
- Proof: `documentation/verification/2026-11-30-retry-failed-wake.md` — C1, C2 and C3 proven; C4 (a live Claude turn at a plan limit, and the note's look) awaits the owner.
- Review: no open Standards or Specifications findings. Dismissed: the positional boolean at the `insertSuggestedMessage` call (matches `suggestionAnswers.ts:36`), and the manual environment delete in the test (matches other harness tests).
- The pre-commit test gate cannot pass in this environment (verified 2026-11-30): the only writable temporary folder is `…/Library/Application Support/Outlore/opencode-sandbox/tmp`, which holds a space and sits inside no repository; with it, `test/work/workingFolders.test.ts` fails on its unquoted `cd`; with a temporary folder inside the repository, three Codex/Vault sandbox tests fail (`test/harness/codex.test.ts`, `test/harness/codexGitGrants.test.ts`, `test/vault/adapterDenial.test.ts`); `/tmp` is not writable in the sandbox. None of the four touches this change; Biome, the workspace typecheck and the new test pass.

## Decisions

- Retry writes a note instead of refusing the retry (the owner's choice, 2026-11-30; CHG-0812).
- The note goes through `insertSuggestedMessage` with `isQueued: false`, so it never counts as the owner's own words (SA-06).
- The work commit skipped the pre-commit hook with the owner's approval, because the gate's failures are environmental, as recorded in State.

## Next

1. On a real thread at a plan limit, change the Companion and press Retry: confirm the thread runs and read the note in the conversation (C4).
2. Confirm the owner's thread was this case (Failed, nothing waiting), since no failed thread of that kind was in the database when checked.
3. Push the branch and open the pull request; `gh` is not signed in in this session, so the PR needs an authenticated client or the owner.

## Open questions

Whether the note's wording suits the conversation, and whether the gate should be fixed for temporary folders with spaces (the `cd` in `workingFolders.test.ts` is unquoted).

## Sources

- [Changelog entry CHG-0812](../../documentation/changelog/0.2.14-Pre-Alpha.md)
- [Proof](../../documentation/verification/2026-11-30-retry-failed-wake.md)
- [thread-handover specifications](../../documentation/capabilities/thread-handover/specifications.md)
- `packages/service/src/work/threadRecovery.ts`, `packages/service/test/harness/claudeRetryWake.test.ts`
