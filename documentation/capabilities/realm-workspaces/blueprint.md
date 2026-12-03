# Realm workspaces blueprint

Status: all five batches' modules built and unit-tested (2026-12-02, CHG-0870 to CHG-0889), for [specifications](specifications.md); `RealmSidebar`, the desktop Crest pill and the Realm-scoped lists are wired (CHG-0890: `shell/sidebar.tsx` feeds `RealmSidebar` with `ReadRealmActivity`, `PinQuest`, `PinOutpost`, flyouts over the panes, the Crest pill and the Workshop; `realms/realmScope.ts` filters lists and names the Realm of new quests and Outposts; `shell/useRealmLocations.ts` keeps one location for each host and Realm); `QuickOpenModal`, `PaneTreeHost`, `usePaneTree`, and Realm management UI are not yet wired, and live desktop and Android checks remain.
It lives in the host service (the Realm and Outpost records, the migration, the activity feed) and in the app (the reactive theme, the Crests, the sidebar, the Arrangements and the split panes), inside the parts of the [architecture](../../architecture.md), under [0030](../../architecture-decision-record/0030-a-realm-is-a-top-level-entity-of-its-host-and-todays-realm-becomes-an-outpost.md) and [0031](../../architecture-decision-record/0031-the-theme-is-reactive-so-a-realm-switch-recolors-the-app-at-once.md).
The build is one iteration, in this order, each step leaving the typecheck and the tests green: (1) the rename of realm to Outpost; (2) the Realm record and its migration; (3) the reactive theme; (4) the Crests and the new sidebar; (5) the Arrangements and the split panes.
Facts about the code come from a read of the code on 2026-12-01 (the pane, host, theme and rename reports of that day); line numbers will have moved.

## Modules

Host service:

- **Outposts** (`packages/service/src/work/outpost*.ts`, renamed from `realm*.ts`, 11 files): today's realm lifecycle (create, rename, reorder, archive, restore) under its new name. Interface: the nine requests of `realmRequests.ts` become `CreateOutpost`, `CreateRepositoryOutpost`, `RenameOutpost`, `ReorderOutposts`, `PreviewOutpostArchive`, `ArchiveOutpost`, `ListArchivedOutposts`, `FindArchivedOutpost`, `RestoreOutpost`, each now taking a `realmId`. Invariant: an Outpost belongs to exactly one Realm, and the table stays `workspaces`; visiting a folder from another Realm than its Outpost's is refused (CHG-0910).
- **Realms** (`packages/service/src/work/realms.ts`, new): the Realm record and its theme. Interface: `ListRealms`, `CreateRealm {name, crest, theme, look}`, `UpdateRealm`, `ReorderRealms`, `PreviewRealmDelete` (counts of Outposts, quests and lore entries), `DeleteRealm` (archives a non-empty Realm with its content; `EraseRealm {realmId, archivedAt}` removes an archived one for good, if it is still in that archive), `RestoreRealm`, with `Realm = {id, name, crest: {hue, emblem}, theme: ClassicTheme | CustomTheme, look, position}` where `ClassicTheme` picks one of One, Iskios, Black & white, Catppuccin, Rosé Pine, Flexoki, or Tokyo Night (each open-source palette pinned with its MIT or Apache-2.0 license notice, like `one.LICENSE`, and any former Slate choice mapped to One) and `CustomTheme` carries the Crest-level controls (base, hue, optional 2-to-3 stop gradient, intensity, texture, and contrast). Invariants: a name is unique on the host; the host always has at least one Realm, and the last cannot be deleted; the migration creates Iskios; the Realm card is the only part a device caches.
- **Realm scopes** (`packages/service/src/lore/`, `connectors/`, `work/companions*`, in place): Lore gains the `Realm` scope (the `lore.ts` literals and `loreContext.ts` text, with a read order of thread, quest, Outpost, Realm, global); `connector_choices` gains a `Realm` level above the Outpost; a Realm's default Companion and presets are fields of the Realm record read when a quest starts. Interface: a quest's effective lore, connectors and Companion are each resolved by one function that walks quest, Outpost, Realm, global.
- **Quest placement** (`packages/service/src/work/questPlacement.ts`, new, replacing about twelve top-thread joins in `missionSummaries`, `mentions`, `usageScope`, `ending`, `realmAccess`, `chronicle`, `ritualStore` and `questMoves`): the one place that says which Realm and Outpost a quest is in. Interface: `placementOf(missionId) → {realmId, outpostId | null}`, `place(missionId, outpost | null)`. Invariant: `missions.realm_id` always equals its Outpost's `realm_id`; a quest of no Outpost carries its Realm directly (the Borderlands).
- **Realm activity** (`packages/service/src/work/realmActivity.ts`, new): what the sidebar's Needs you and Running lists read. Interface: `ReadRealmActivity {realmId} → {needsYou: Row[], running: Row[]}` where a row is a quest or errand, its Outpost, its state and since when. It derives from the open questions and thread states that `ListOpenQuestions` and the mission summaries already hold. Chronicle gains a `realmId` filter in the same step.
- **Outpost rename migration** (`packages/service/src/core/*StoreMigrations.ts`, after `0083_companion_frames`): rewrites the persisted literals before the new meaning of `realm` exists: `connector_choices.kind 'Realm'`, the usage dimension `Realm`, the Chronicle kinds, and the `#realm:<id>` tokens in stored message text. Interface: a migration that is idempotent and reversible only by restore from backup, as the others are.

App:

- **Theme tokens** (`apps/app/src/foundation/theme*.ts`, `deriveTokens.ts`, `customTokens.ts`, `readableTokens.ts`, `oklch.ts`, `palettes.ts`): a pure `deriveTokens(realmTheme, look) → Tokens` that maps a Classic theme to its clean built-in palette and derives a Custom theme in OKLCH (sRGB gamut halving and warm-hue mud avoidance, per the [Crest theming research](../../research/crest-theming-2026-12-01.md)) from base palette, hue, optional 2-to-3 stop gradient (linear, radial, or angular), intensity, texture, and contrast, clamping every surface stop's lightness and chroma directly to WCAG 2.1 (at least 4.5:1 for primary and secondary text as opaque or contrast-checked tokens, 3:1 for icons and control borders, state colors untinted, and tightened floors under OS Reduce Transparency and Increased Contrast). The editor pairs instant recoloring with live-preview Undo, constrained Shuffle, one-tap Classic presets, and per-setting reset. A `ThemeProvider` with `useTheme()` and a style factory replaces the module-level `colors` of 144 files and the 110 `StyleSheet.create` calls so a Realm switch changes tokens in place with no reload and no unmounted screen. Whether the provider writes CSS custom properties on web and a context on Android is decided when building, behind this interface.
- **Crest** (`apps/app/src/crest/`, reduced): `CrestView {hue, emblem, size}` drawing a shield (the Shield plate path of the removed `crestShapes.ts`) in the hue with an emblem from `foundation/emblems.tsx`, and `shuffleCrest` giving a fresh emblem and hue (dead `crestOf` removed in CHG-0881). The 32 heraldic charges and the studio are not restored, so no CC BY credit is needed unless they are.
- **Realm cards** (`apps/app/src/realms/realmCards.ts`, new): the device's copy of each known host's Realms. Interface: `useRealms() → {realms: (Realm & {hostId, reachable})[]}` merging the live list of the connected host with cached cards of the others, stored by `(hostId, realmId)` through a storage adapter (the browser's storage, the secure store on a phone, a memory store in tests). Invariant: the cache holds only the card, never content, and a card of a host the device never reached does not exist.
- **Realm switch** (`apps/app/src/realms/switchRealm.ts`, new, using `useHostConnection`): `switchRealm(realm)` is a swap of tokens and sidebar on the connected host and the existing host switch (`dispatch({type: "host"})`) on another; it opens an unreachable host's Realm as unreachable and offers `retry`, and never reads another host. This is the only module that knows a Realm is bound to a host.
- **Arrangement** (`apps/app/src/shell/arrangement*.ts`, new, replacing the 1-D chain of `paneChain.ts`, `paneIds.ts` and `paneSession.ts`): a pure split tree and its operations. Interface: `Arrangement = Leaf(paneId) | Split(axis, [Arrangement], weights)`; `open(a, source, pane)` (to the right of its source), `splitDown`, `dropOnEdge`, `fold`, `reveal`, `resize`, and `layoutOf(a, {width, height}, minPaneWidth = 380) → slots` that folds the least recently used panes. Invariants: no horizontal cut crosses more than 4 panes, no vertical cut more than 2, no slot narrower than 380 px, a single remaining child collapses its split.
- **Arrangement store** (`apps/app/src/shell/arrangementStore.ts`, new): each quest's remembered Arrangement per host and device. Interface: `load(hostId, questId) → Arrangement | null`, `save(...)`. Pins are not stored here: they are read from the host. A versioned record in device storage (replacing the one global `outlore:pane-weights-2` array); once the quest's pane list is complete, panes whose errand no longer exists are not shown and the rest keep their shape, and they leave the record with the owner's next change, except panes the owner opened that the list does not include yet, which are kept until it does; closing the last pane removes the record.
- **Realm sidebar** (`apps/app/src/shell/realmSidebar/`, replacing `sidebar.tsx`, its 94 realm references, and `hostMenu.tsx`): composes the header, the search field, Needs you, Running, the pinned Arrangements, the Outposts line with its flyout and the Crest pill from `ReadRealmActivity`, the Outposts and the Arrangement store. Interface: one component taking the active Realm and callbacks; the Outposts line's order (pinned, then recent, four, then "+N") is a pure function. The pill's style (`Icons` or `Dots`) is a device preference beside the Islands settings (`foundation/islands.ts`), read by the pill and by the phone's side menu.
- **Quick open** (`apps/app/src/shell/quickOpen/`, new): the centered window and its shortcuts (⌘K, ⌘T). It reads `ListMissions` with its `search` field (questRequests.ts) for the host's Realms, the Realm cards for other hosts, and the device's recent quests from the Arrangement store. Interface: one component taking the active Realm and the open panes; ranking (current Realm, then the host's other Realms, then other hosts' cards, then actions) is a pure function.
- **Panes** (`apps/app/src/shell/paneHost.tsx`, `usePaneChain.ts` → `usePaneTree.ts`, `paneNotches.ts`, `paneStrip.tsx`): draws the slots of `layoutOf` as Islands cards or Flat panes, with resizers on both axes and notches per row. The phone's `narrowAppScreen.tsx` does not use the tree.
- **Hosts in the Workshop** (`apps/app/src/settings/`, new card): the host list, Add a host and the pairing code move here from the top bar, with the host menu removed.

## Data

- **Host** (`outlore.sqlite`): `realms` (id, name, crest hue and emblem, theme fields, look, position, created_at); `workspaces.realm_id` (the Outposts); `missions.realm_id`; a nullable `pinned_at` on `workspaces` and `missions` for the Pins (kept on the host, CHG-0865); `lore` rows and `connector_choices` rows gain the Realm level; the Realm record holds a default Companion and presets. The old `workspaces.crest` column is dropped or left unread.
- **Device**: the Realm cards by `(hostId, realmId)` and the Arrangements by `(hostId, questId)`, in the storage each platform already uses for its preferences.
- Permissions, Rituals and budgets keep their scopes and follow the Outpost's `realm_id`.

## Seams

- **Device storage**: the browser's storage and the phone's secure store; adapters: production per platform, in-memory for tests.
- **Host links**: what `useHostConnection` opens; adapters: the real link, a fake client with scripted reachability for the Realm switch tests.
- **Theme output**: CSS custom properties on web, a React context on Android; adapters: both behind `useTheme()`, and a plain object in tests.

## Acceptance

| Acceptance criterion | Module and test seam |
| --- | --- |
| 1. Migration keeps everything under Iskios | Realms and the rename migration: a store test on a copy of a populated database, counts of quests, lore, permissions and connector choices before and after. |
| 2. A Realm switch recolors with no reload | Theme tokens and Realm switch: a component test that switching the active Realm changes the tokens and keeps a typed draft and the open conversation. |
| 3. An unreachable host opens nothing else | Realm switch: a fake host link that is unreachable; assert no request goes to another host and a retry is offered. |
| 4. Arrangement restored after restart, Pin removed alone | Arrangement store: save, reload from a fresh store, unpin; assert the Arrangement remains. |
| 5. Split limits and fold order | Arrangement: property tests of `open`, `splitDown`, `dropOnEdge` and `layoutOf` over random sizes. |
| 6. Needs you and Running are exact | Realm activity: a service test on a Realm with quests and errands in every state. |
| 7. No former realm name remains; old mentions open | A grep test of the contracts, service and app, plus a migration test of a stored `#realm:` token. |
| 8. Realm scopes apply and deletion warns | Realm scopes and Realms: service tests of the resolution order (lore, connectors, Companion) across two Realms, and of `PreviewRealmDelete` and `DeleteRealm` including the last-Realm refusal. |
| 9. Archive, restore, erase and last-Realm refusal | Realms: a store test of `DeleteRealm`, `RestoreRealm` and `EraseRealm` on a Realm with content, and of the refusal on the last Realm. |
| 10. A Pin follows its Realm; theme edits show at once | Realms and Arrangement store: a Pin read on a device with an empty Arrangement store gives a plain row; a Realms update changes the tokens in a component test. |
| 11. Quick open order, scope and focus | Quick open: unit tests of the pure ranking over two Realms of one host and a card of another host, and a component test that Enter on an open quest focuses its pane. |
| 12. Every theme stays readable | Theme tokens: a test over all Classic themes and a property test over random Custom theme controls and Looks computing the WCAG ratio of every text, icon and border pair against its surface (including every stop of any gradient). |

## Requirements

| Requirement | How the design meets it |
| --- | --- |
| A Realm stays on its host | Realms live in the host's store; Realm switch is the only module that knows hosts, and Realm cards hold no content. |
| Same features in every app | The tokens, the Crest and the sidebar are shared Expo code; `layoutOf` returns one slot on a narrow window, which the phone flow already shows. |
| Local data | Only Realm cards and Arrangements are kept on a device. |
| No compatibility promise; breaking changes listed | The migration changes persisted literals, and the release notes of 0.3.0-Alpha say so. |

## Alternatives

- **A column list of at most two panes** instead of the split tree: cannot express three panes over one wide pane, which the owner wants ("any shape").
- **Pins and Arrangements both on the device**: simpler, but a Pin would not follow the Realm to the phone.
- **Realm cards fetched live from every host**: needs several live links, which the stack does not do.
- **One migration that renames and adds the Realm together**: rejected for the risk of the new `realm` meaning colliding with stored `realm` tokens.

## Open

- **The Outposts line's "recent" order.** Recommended: the last activity of any quest in the Outpost, from the mission summaries.
- **The source of the Needs you rows for errands.** Recommended: confirm that `ListOpenQuestions` and the mission summaries carry errand states; if not, add them to `ReadRealmActivity`.
- **How the Crests overflow the pill** with many Realms. Recommended: shrink to a minimum, then scroll with edge fades.
- **The phone's side menu and bar** (Crests in a bottom row, the Outposts tab) are specified but not designed module by module here: `narrowAppScreen.tsx` and `phoneSelection.ts` (78 realm references) need their own pass, weighing the [Crest mobile patterns](../../research/crest-theming-2026-12-01.md#5-phone-crestmobile) (horizontal swipe between Realms with color cross-fade, jump-as-neighbour motion, and a compact bottom pill; skipping the 4-column pin tile grid).
