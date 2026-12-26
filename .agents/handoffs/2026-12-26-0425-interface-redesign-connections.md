# Handoff: the interface redesign, batch 8, third part

Supersedes: `2026-12-26-0330-interface-redesign-look-and-feel.md`
Workspace: Dyrits/OUTLORE, branch `iterate/redesign-connections`, stacked on `iterate/redesign-appearance`

To resume: read this whole file first. Treat every claim in State not marked verified as unverified, and check it against the Sources. Read the superseded handoff only when something here cannot be resolved from this file and its Sources. Confirm what was in flight and what you will do next with the user before starting. Never edit this file: a later state goes into a new handoff.

## Goal

Keep the core of the app and make the interface much better, on every menu and page and on the phone, as the next experimental version, with the design choices left to the agent (owner, 2026-12-25). Done when every batch of the plan is merged and released.

## State

- Batches 1 to 8's second part are pull requests 81 to 95, stacked, open, not merged (assumed).
- Pull request 86 is over CodeRabbit's limit of 100 files; a second agent reviewed it instead (owner's ask, 2026-12-26) and its findings are fixed and merged up (assumed).
- CodeRabbit has reviewed 87 to 91; their findings are fixed, 91's as "Fix what the review of the quest details page found (CHG-1075)", merged up to `iterate/redesign-appearance` (verified, `git ls-remote`). Its review of 92 was asked at 03:45Z on 2026-12-26; 93, 94 and 95 are not asked yet (assumed).
- Batch 8's third part (CHG-1080), Providers, Connectors and Remote access, is committed as "Lay out Providers, Connectors and Remote access as settings (CHG-1080)", 331c4da (verified, `git log`). Its pull request is opened after this handoff, onto `iterate/redesign-appearance` (assumed).
- The full suite (731 files, 5806 tests) and the desktop build passed; after the last test-only changes `apps/app/test/settings` and `connectors`, `bun run typecheck`, `bun run check` at its baseline and the 8 live checks passed (verified on 2026-12-26).
- Proof: [the verification record](../../documentation/verification/2026-12-26-redesign-connections.md), proven but for the look, which awaits the owner.
- Review: one fresh reviewer, two axes. Fixed: head buttons that could not wrap, focus lost after Rename, search and scroll on a connector's page, tile widths, a switch's refusal shown far from it, stale "Vault tab" words, test placement. Left: the new account forms open at the card's foot, and switching between them drops what was typed. The reviewer was not asked a second time.

## Decisions

- Remote access keeps Hosts (computers this one can drive) apart from Paired devices (those that drive this one), although the mockup draws one list: they are different things with different actions.
- Code Mode sits below the connector tiles on the section's first page, not on the Borderlands' page.
- Computer name stays the first card of Providers.

## Next

1. Open the pull request. Request CodeRabbit reviews one at a time (its free limit is about one an hour) for 93, 94, 95, then this one, and address findings on each batch's branch, merging up.
2. Batch 8, fourth part: the text size and density settings the Look and feel mockup shows. Then 9 (other pages) and 10 (accessibility, screenshots, release notes).
3. Ask the owner before merging any pull request of this redesign, in order from 81.

## Open questions

- Should Realms start in the Outlore theme? Asked in the project thread, not answered. The owner answers.
- **Replace API key** from an account's menu has the focus problem Rename had; it predates this batch. Batch 10.
- Rename takes the focus 80 ms after the menu closes; not checked on a phone's app.
- At 320px wide the Computer name card's Rename button passes the edge; it predates this batch. Batch 10.
- Text typed in an Outpost's quest search is lost when the panes are built again.
- In a column about 340px wide the composer's model and permission buttons wrap onto two lines, and an unbroken preset name pushes the **Overwrite** button out. Batch 10.
- On a phone, the message box's model button opens a panel about 275px wide, where a chain row cuts the model's name to a few letters. Batch 9 or 10.
- In every `ActionMenu`, Space does not run an item and focus does not move into the list; web tabs outside the phone's tab bar expose no selected state. Batch 10.
- The Inbox preview's header does not name its conversation. Batch 9.
- No test mounts `AppScreen`, so which of the Workshop's list and sections a window draws is covered by the live checks only.
- `questActions.test.ts` (CHG-1073) replaces modules with `vi.mock`, against the conventions; `choose` in `fixtures/channelListHost.ts` shows how to use a menu without it.

## Sources

- [The redesign plan](../../documentation/art-direction/2026-12-25-interface-redesign.md)
- Mockups: https://claude.ai/artifact/HbWqR1C1cRpXvM4metrtXV
- [Changelog](../../documentation/changelog/0.4.3-Experimental.md)
- Pull requests: https://github.com/Dyrits/OUTLORE/pull/81 to /95
