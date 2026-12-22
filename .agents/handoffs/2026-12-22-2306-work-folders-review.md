# Handoff: implement the architecture review's candidates

Supersedes: 2026-12-22-2110-work-folders.md
Workspace: Outlore repository, branch `iterate/work-folders` (from `main`)

To resume: read this whole file first. Treat every claim in State not marked verified as unverified, and check it against the Sources. Read the superseded handoff only when something here cannot be resolved from this file and its Sources. Confirm what was in flight and what you will do next with the user before starting. Never edit this file: a later state goes into a new handoff.

## Goal

The owner's choice of 2026-12-22 on the architecture review: implement every candidate, the four bugs first, one pull request per batch, each wrapped up and reviewed by CodeRabbit. Later that day the owner approved merging each pull request of this work once it is reviewed and its findings addressed.

## State

- Verified (run 2026-12-22): pull requests 61 to 72 (CHG-1045 to CHG-1056) are merged into `main`.
- Verified (run 2026-12-22): candidate 8 (CHG-1057) is delivered in two parts, since CodeRabbit skips a pull request over 100 files. Pull request 74 (`command/`) is reviewed and merged.
- Assumed: pull request 73 (the rest) awaits its CI run and review.
- Verified (run 2026-12-22): the [proof](../../documentation/verification/2026-12-22-work-folders.md) of CHG-1057 is proven, with the comparison script replaced after the review of 74.
- Found, not fixed: the recording patch `documentation/readme/recording/demo-harness.patch` no longer applies to `fakeHarness.ts`, on `main` either.
- Found, not fixed: `begin` in `apps/app/src/dictation/useDictation.ts` has no single-flight guard; the microphone button is disabled while it checks, so a normal press cannot start it twice.

## Decisions

- `threadStatus.ts` went to `quests/`: the Ritual row reads it, and it reads nothing of the thread work.
- `work/accounts.ts` stays in `work/`, since it depends on the thread work; the other account modules moved.
- A restart gives back context and not messages, and a stop by the owner gives nothing back.

## Next

1. Take CodeRabbit's review of 73, and merge it when addressed and green.
2. Optional, no change in behavior: the rest of candidate 9 (states that already block a second press) and the review's "Also noted" items. Check each finding against the current code first.

## Open questions

- Removing the global thread that no screen shows changes behavior and needs the owner's yes.
- From before the review, still needing the owner: sidebar display modes, the layout-editing toggle, the scroll cue, the drafted capabilities (computer use, check-ins), and where a copy of the data folder before an update goes and how long it is kept.

## Sources

- `documentation/architecture-audit/architecture-audit-2026-12-22-0145.html`
- `documentation/changelog/0.4.2-Experimental.md` (CHG-1045 to CHG-1057)
- `documentation/architecture.md` ("Inside the host service")
- `documentation/verification/2026-12-22-work-folders.md`
