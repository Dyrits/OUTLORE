import type { RealmId, Settings } from "@outlore/contracts";
import { Effect } from "effect";
import { type RunnerChoice, runnerOf } from "../harness/index.ts";
import { readRealmRunner } from "./realmCompanions.ts";

/** The runner a new quest's request names, and the one the quest starts on. */
// What is admitted before the quest is recorded and what is recorded both come from here, so the checked runner is the
// recorded one. A null `takeoverRealmId` keeps a Realm's default Companion from taking over the owner's own choice.
export const resolveStartRunner = Effect.fnUntraced(function* (
  settings: Pick<Settings, "backups" | "defaultHarness">,
  choice: RunnerChoice,
  takeoverRealmId: RealmId | null,
) {
  const requested = runnerOf(
    { accountId: null, effort: "default", harness: settings.defaultHarness, model: "default" },
    choice,
  );
  const realmCompanion = takeoverRealmId === null ? null : yield* readRealmRunner(takeoverRealmId);
  return { realmCompanion, requested, start: realmCompanion ?? { ...requested, backups: settings.backups } };
});
