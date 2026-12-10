import type { RealmId, Settings } from "@outlore/contracts";
import { Effect } from "effect";
import { type RunnerChoice, runnerOf } from "../harness/index.ts";
import { readRealmRunner } from "./realmCompanions.ts";

/**
 * The runners of a new quest. `requested` is what the request names over the Workshop's default harness. `start` is the
 * one the quest runs on: the default Companion of `takeoverRealmId` with its backups when that Realm has one, else the
 * requested runner with the Workshop's backups. A null Realm never takes over. Both what is admitted before the quest is
 * recorded and what is recorded come from here.
 */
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
