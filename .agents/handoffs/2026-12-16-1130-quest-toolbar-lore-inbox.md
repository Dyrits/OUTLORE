# Handoff: the quest toolbar, the Chronicler screen, Lore and the Inbox

Supersedes: `2026-12-16-1115-quest-toolbar-lore-inbox.md`
Workspace: Outlore repository, branch `iterate/quest-panel-toolbar` (from `main` at `701564b4`)

To resume: read this whole file first. Treat every claim in State not marked verified as unverified, and check it against the Sources. Confirm what was in flight and what you will do next with the user before starting. Never edit this file: a later state goes into a new handoff.

## Goal

Four interface changes (and the release-stamp fix) the owner asked for on 2026-12-16, in one branch: remove the errands button of the top bar, rework the quest list's toolbar, remove the Chronicler panel, redesign the Lore tab, and make the Inbox a mailbox with a preview. Done when the owner has seen them on a running window and merged the branch.

## State

- Verified (tests run 2026-12-16): app, contracts, controller, channel and relay tests pass, typecheck and Biome pass; `packages/service` tests fail here only for an SQLite error under plain Node and the package is unchanged.
- In the branch: the release-stamp fix (CHG-1031; `.github/workflows/package.yml` and its relay test, applied from a patch another thread handed over). Its relay test passes; no tag build has run it.
- "Chronicler panel" was read as the global conversation (sidebar button and screen). Each Outpost's channel conversation, the service's global thread and stored data are kept.
- The Inbox preview starts with no selection and needs 1000 px of window.

## Decisions

- Lore: compact rows that open on a press (owner's card, 2026-12-16).
- Inbox: the preview reads and replies in place (owner's card, 2026-12-16).
- The quest list keeps Expand, Fold and Close in a slim row above the search row.

## Next

1. The owner's live check, then answer the Chronicler question in the proof.

## Open questions

- Should the Chronicler removal also take the channel conversations and the service side?

## Sources

- `documentation/changelog/0.4.2-Experimental.md`
- `documentation/verification/2026-12-16-quest-toolbar-lore-inbox.md`
- `apps/app/src/shell/inboxPage.tsx`, `apps/app/src/lore/lore.tsx`, `apps/app/src/shell/columns/questColumn.tsx`
