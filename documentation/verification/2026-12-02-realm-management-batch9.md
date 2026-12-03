# Verification: Realm management and Realm scopes (Realm workspaces Batch 9)

Date: 2026-12-02. Starting revision: `27ceba3a` (`worktree/realms-redesign-batch9`). Overall: C1 to C4 proven by service and rule tests; C5 proven by typecheck and bundle only; C6 not run.

## Claims

- **C1.** The owner saves lore at an active Realm's scope; an archived or unknown Realm is refused.
- **C2.** `ListRituals` with a Realm lists only that Realm's Rituals.
- **C3.** A Chronicle Reply with no Outpost opens its quest in the Borderlands of the Realm named, and an Outpost's own Realm always wins.
- **C4.** The pure rules behave as specified: an empty Realm is deleted at once and one that holds anything waits for confirmation, reordering stays inside the list, a Realm preset replaces a tier by its name as the service resolves it, and the Create Realm dialog lists this computer only where the window has one.
- **C5.** The Create Realm dialog, the Workshop's Realms section, the archived Realms and the lore form are wired into the app.
- **C6.** These screens look and behave right in the Electron window, in a browser and on an Android phone.

## Evidence

- **C1 (proven)**: `bun run test packages/service/test/lore/ownerRealmLore.test.ts`.
- **C2 (proven)**: `bun run test packages/service/test/work/realmRituals.test.ts`.
- **C3 (proven)**: `bun run test packages/service/test/work/chroniclerReplyRealm.test.ts`.
- **C4 (proven)**: `bun run test apps/app/test/settings/realmDeletion.test.ts apps/app/test/settings/realmSettingsRules.test.ts apps/app/test/settings/realmPresetRules.test.ts apps/app/test/realmManagement apps/app/test/realms/realmName.test.ts`.
- **C5 (typecheck and bundle only)**: `apps/app` `tsc --noEmit` and `expo export --platform web` pass; no test mounts the new screens.
- **C6 (not run)**: needs the owner's eyes.

## After the PR #23 review (CHG-0912, 2026-12-03)

- **C1 (extended, proven)**: a repeated `SaveIntel` under one `requestId` saves one entry (`ownerRealmLore.test.ts`).
- **C3 (strengthened, proven)**: the chosen Outpost of the Reply test now lies outside the default Realm.
- **C4 (extended, proven)**: `bun run test apps/app/test/settings/realmPresetRules.test.ts apps/app/test/settings/useRealmPresetSave.test.ts apps/app/test/settings/useSentValue.test.ts apps/app/test/settings/realmAppearanceCard.test.ts apps/app/test/realmManagement apps/app/test/lore/loreRequests.test.ts`; the Archive's search now filters the archived Realms.
- **C5 and C6**: unchanged, the web bundle export was not run again.

## Reproduce

```bash
bunx biome check packages apps
bun run typecheck
bun run test apps/app packages/contracts packages/service/test/lore packages/service/test/work/realmRituals.test.ts packages/service/test/work/chroniclerReplyRealm.test.ts packages/service/test/work/replies.test.ts
(cd apps/app && bunx expo export --platform web --output-dir "${TMPDIR:-/tmp}/outlore-web")
```

## Not run

Live Electron window, browser and Android device. To check by eye: the Create Realm dialog on a narrow window, choosing another host in it (and cancelling afterwards, which stays on that host), Add a host from it and the return to the draft, dragging a Realm in the Workshop, and the Realms section on a phone.

## Not offered

Naming a tier differently in a Realm and Realm presets beyond the three tiers (the service resolves neither into work), and dragging Crests in the pill itself.
