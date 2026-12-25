# Handoff: the interface redesign, batch 7, first part

Supersedes: `2026-12-25-1905-interface-redesign-new-quest.md`
Workspace: Dyrits/OUTLORE, branch `iterate/redesign-pages`, stacked on `iterate/redesign-new-quest`

To resume: read this whole file first. Treat every claim in State not marked verified as unverified, and check it against the Sources. Read the superseded handoff only when something here cannot be resolved from this file and its Sources. Confirm what was in flight and what you will do next with the user before starting. Never edit this file: a later state goes into a new handoff.

## Goal

Keep the core of the app and make the interface much better, on every menu and page and on the phone, as the next experimental version, with the design choices left to the agent (owner, 2026-12-25). Done when every batch of the plan is merged and released.

## State

- Batches 1 to 6 are pull requests 81 to 88, stacked, open, not merged (verified, GitHub API, 2026-12-25).
- The first part of batch 7 (CHG-1073), the column headers, is committed as "Say where a thread stands in its header (CHG-1073)", e3070cb (verified, `git log`). Its pull request is opened after this handoff, onto `iterate/redesign-new-quest` (assumed).
- The full suite (710 files, 5703 tests), then the app tests after the added checks (320 files, 2435 tests), `bun run typecheck` and the desktop build passed (verified on 2026-12-25).
- Proof: [the verification record](../../documentation/verification/2026-12-25-redesign-headers.md), proven but for the look, which awaits the owner. A second agent reproduced it and found the checks weak; the stricter checks were rerun by the author only.
- Review: one fresh reviewer, two axes; findings fixed but the two named in the proof. The reviewer was not asked a second time.
- CodeRabbit refuses pull request 86: 107 files, over its limit of 100 (verified, its reply).

## Decisions

- One menu for both widths: `questActions.tsx` draws Done and **⋯** on the phone and in a column.
- A quest's title has no drawing before it, beside its state; an errand and a Ritual keep theirs.
- A failed answers switch opens a sheet, since the menu is closed by then.

## Next

1. Open the pull request. Request a CodeRabbit review for 88 and then this one, one at a time (its free limit is about one an hour), read what 87's returned, and address findings on each batch's branch, merging up.
2. Batch 7, second part: quest details, Companions, quest list, Rituals.
3. Ask the owner before merging any pull request of this redesign, in order from 81.

## Open questions

- Should Realms start in the Outlore theme? Asked in the project thread, not answered. The owner answers.
- What to do about pull request 86, too large for CodeRabbit: split it, or accept the fresh-agent review it had. The owner answers.
- In a column about 560px wide a long title is cut short, a Companions row squeezes its model's name out, and the composer's model and permission buttons wrap onto two lines. Batch 7.
- The web tabs outside the phone's tab bar expose no selected state to assistive technology. Batch 10 of the plan.
- On a phone, a channel's own tabs are icons only but for the selected one; the Workshop's name stands twice on its first screen; the Inbox preview's header does not name its conversation. Batches 7 and 8.

## Sources

- [The redesign plan](../../documentation/art-direction/2026-12-25-interface-redesign.md)
- Mockups: https://claude.ai/artifact/HbWqR1C1cRpXvM4metrtXV
- [Changelog](../../documentation/changelog/0.4.3-Experimental.md)
- Pull requests: https://github.com/Dyrits/OUTLORE/pull/81 to /88
