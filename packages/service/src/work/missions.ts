import {
  type EffortChoice,
  MissionId,
  type ModelChoice,
  type RealmId,
  type StartChoices,
  ThreadId,
} from "@outlore/contracts";
import { Clock, Effect } from "effect";
import { SqlClient } from "effect/sql";
import { invalid, isReached, newId, readGlobalBudget, readSettings, saveStartChoices } from "../core/index.ts";
import { checkAccount, type RunnerChoice, runnerOf } from "../harness/index.ts";
import { applyDefaultBudget } from "./budgetChanges.ts";
import { budgetRefusalOf } from "./budgetScopes.ts";
import { insertJournal } from "./journal.ts";
import { insertMessage } from "./messaging.ts";
import { requireActiveOutpost } from "./outpostAccess.ts";
import { resolvePlacementRealm } from "./questPlacement.ts";
import { readRealmRunner } from "./realmCompanions.ts";
import { readOutpostPermissionMode } from "./threadPermissionMode.ts";
import { newQuestTitle } from "./titles.ts";
import { attachWorkspace } from "./workspaces.ts";

/** Where a started quest goes and whose Companion starts it, beyond its folder: the Realm of a quest with no Outpost, and whether the Realm's default Companion takes over. */
export type StartPlacement = {
  readonly realmId: RealmId | null;
  readonly shouldUseRealmCompanion: boolean;
};

/**
 * Records the mission, its top thread in the chosen workspace or none, and the first message.
 * Callers run it in a transaction.
 */
export const insertMission = Effect.fnUntraced(function* (
  text: string,
  choice: RunnerChoice & { readonly effort: EffortChoice; readonly model: ModelChoice },
  workspacePath: string | null,
  shouldRememberChoices = true,
  outpost: { name: string } | null = null,
  attachmentIds: ReadonlyArray<string> = [],
  outpostId?: string | null,
  placement: StartPlacement = { realmId: null, shouldUseRealmCompanion: false },
) {
  const started = yield* insertQuest(
    {
      attachmentIds,
      firstMessage: text,
      outpost,
      ...(outpostId === undefined ? {} : { outpostId }),
      realmId: placement.realmId,
      shouldInheritOutpostPermissions: true,
      shouldRememberChoices,
      shouldUseRealmCompanion: placement.shouldUseRealmCompanion,
      title: newQuestTitle,
    },
    choice,
    workspacePath,
  );
  if (started.messageId === null) return yield* Effect.die("A mission started with text recorded no first message.");
  return {
    messageId: started.messageId,
    missionId: MissionId.make(started.missionId),
    threadId: ThreadId.make(started.threadId),
    threadsToWake: started.threadsToWake,
  };
});

/**
 * Records a quest, its top thread, and its first message when it has one; a Ritual's quest has none until its first run
 * (rituals). A title given by `isTitleByOwner` is kept against agents' renames. Callers run it in a transaction.
 */
export const insertQuest = Effect.fnUntraced(function* (
  quest: {
    /** Internal flag for historical origin repair: allows placing a channel inside an already-archived Realm. */
    readonly allowArchivedRealm?: boolean;
    /** The files attached to the first message, added beforehand as drafts (message-attachments). */
    readonly attachmentIds?: ReadonlyArray<string>;
    readonly firstMessage: string | null;
    /**
     * The outpost to place the quest in, by id, instead of by `workspacePath`; it must exist. An outpost tied to no folder
     * gives the quest its lore and no folder to work in. Null with a null path places the quest in the Borderlands.
     */
    readonly outpostId?: string | null;
    readonly isChannel?: boolean;
    readonly isTitleByOwner?: boolean;
    readonly outpost: { name: string } | null;
    /** The Realm of a quest with no Outpost, or whose folder becomes a new Outpost; null is the default Realm. */
    readonly realmId: RealmId | null;
    readonly shouldInheritOutpostPermissions?: boolean;
    readonly shouldRememberChoices: boolean;
    /** Whether the Realm's default Companion starts the quest: true only for a quest the owner started without choosing a Companion. */
    readonly shouldUseRealmCompanion: boolean;
    readonly title: string;
  },
  choice: RunnerChoice & { readonly effort: EffortChoice; readonly model: ModelChoice },
  workspacePath: string | null,
) {
  const { outpost, shouldRememberChoices } = quest;
  const sql = yield* SqlClient.SqlClient;
  const global = yield* readGlobalBudget;
  // A reached global budget refuses new missions (budget-control, Reaching a limit).
  if (quest.isChannel !== true && isReached(global.limits, global.spent))
    return yield* invalid("The global budget is reached. Raise it in the Workshop to start a mission.");
  const settings = yield* readSettings;
  const requested = runnerOf(
    { accountId: null, effort: choice.effort, harness: settings.defaultHarness, model: choice.model },
    choice,
  );
  const { accountId, effort, harness, model } = requested;
  const outpostId = quest.outpostId ?? null;
  if (outpostId !== null) {
    yield* requireActiveOutpost(outpostId);
  }
  const workspaceId =
    outpostId !== null
      ? outpostId
      : workspacePath === null
        ? null
        : yield* attachWorkspace(workspacePath, outpost, quest.realmId);
  const realmId = yield* resolvePlacementRealm(workspaceId, quest.realmId, quest.allowArchivedRealm ?? false);
  const realmCompanion = quest.shouldUseRealmCompanion ? yield* readRealmRunner(realmId) : null;
  // The request's account must exist only when its Companion starts the quest: the Realm's default replaces it unused.
  if (realmCompanion === null) yield* checkAccount(requested);
  const currentRunner = { accountId, backups: settings.backups, effort, harness, model };
  const startRunner = realmCompanion ?? currentRunner;
  // A reached account budget refuses a quest started on that account (budget-control, Reaching a limit).
  const accountBudgetRefusal = yield* budgetRefusalOf(null, startRunner, "Account");
  if (quest.isChannel !== true && accountBudgetRefusal !== null) return yield* invalid(accountBudgetRefusal);
  const permissionMode =
    quest.shouldInheritOutpostPermissions === true && workspaceId !== null
      ? yield* readOutpostPermissionMode(workspaceId)
      : null;
  const now = yield* Clock.currentTimeMillis;
  const missionId = yield* newId;
  const threadId = yield* newId;
  yield* sql`INSERT INTO missions (id, top_thread_id, title, created_at, last_activity_at, is_title_by_user, realm_id)
      VALUES (${missionId}, ${threadId}, ${quest.title}, ${now}, ${now}, ${quest.isTitleByOwner === true ? 1 : 0}, ${realmId})`;
  // The Charter's backup Companions (or the Realm's default Companion stack) are the new thread's own from the start.
  yield* sql`INSERT INTO threads (id, mission_id, state, harness, account_id, model, effort, workspace_id, title, backups, permission_mode)
      VALUES (${threadId}, ${missionId}, 'Resting', ${startRunner.harness}, ${startRunner.accountId}, ${startRunner.model}, ${startRunner.effort}, ${workspaceId}, ${quest.title}, ${JSON.stringify(startRunner.backups)}, ${permissionMode})`;
  const opening =
    quest.firstMessage === null
      ? null
      : yield* insertMessage({
          fromThreadId: null,
          isQueued: false,
          isResult: false,
          text: quest.firstMessage,
          threadId,
          ...(quest.attachmentIds === undefined ? {} : { attachmentIds: quest.attachmentIds }),
        });
  yield* insertJournal(missionId);
  yield* applyDefaultBudget(missionId, settings.defaultMissionBudget);
  // A mission opened from an off-topic suggestion is not the owner's own start, so the prefill stays; nor is a request the
  // Realm's default replaced remembered when it names an account that does not exist.
  const isRemembered =
    shouldRememberChoices &&
    (yield* checkAccount(requested).pipe(
      Effect.as(true),
      Effect.catchTag("ServiceFailure", () => Effect.succeed(false)),
    ));
  if (isRemembered)
    yield* saveStartChoices({
      accountId: accountId as StartChoices["accountId"],
      effort,
      harness,
      model,
      workspacePath,
    });
  return { messageId: opening?.messageId ?? null, missionId, threadId, threadsToWake: opening?.threadsToWake ?? [] };
});
