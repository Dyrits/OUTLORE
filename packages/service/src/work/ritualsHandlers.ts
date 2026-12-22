import type { CreateRitual } from "@outlore/contracts";
import { Effect } from "effect";
import { SqlClient } from "effect/sql";
import { invalid } from "../core/index.ts";
import { validateScope } from "../ritualReads/index.ts";
import type { HandlerDependencies, OwnerHandlers } from "./requestContext.ts";
import { createRitual, deleteRitual, listRituals, readRitual, updateRitual } from "./ritualStore.ts";
import { runRitual } from "./rituals.ts";
import { findFolderOutpost } from "./workspaces.ts";

/**
 * Refuses a creation that names both an Outpost by id and a folder path, or names a folder-backed Outpost by id when
 * no origin quest settles placement (`outpostId` is only for Outposts tied to no folder).
 */
const validatePlacement = Effect.fnUntraced(function* (create: typeof CreateRitual.Type) {
  if (create.originMissionId !== undefined || create.outpostId === undefined) return;
  if (create.workspacePath !== null)
    return yield* invalid("Choose either an Outpost by id or a folder path, not both.");
  const sql = yield* SqlClient.SqlClient;
  const [outpost] = yield* sql<{ path: string | null }>`SELECT path FROM workspaces WHERE id = ${create.outpostId}`;
  if (outpost !== undefined && outpost.path !== null)
    return yield* invalid("Name an Outpost with a folder by its folder path, not by id.");
});

/** The Realm a request for a new Ritual names, or null when it names none, names an Outpost by id, or its folder is already an Outpost: its own Realm then applies. */
const readNamedRealm = Effect.fnUntraced(function* (create: typeof CreateRitual.Type) {
  if (create.realmId === undefined || create.outpostId !== undefined) return null;
  const isOutpostFolder = create.workspacePath !== null && (yield* findFolderOutpost(create.workspacePath)) !== null;
  return isOutpostFolder ? null : create.realmId;
});

/** Requests for rituals share the service request context. */
export const ritualsHandlers = ({ commands }: Pick<HandlerDependencies, "commands">) =>
  ({
    CreateRitual: (create) =>
      commands.run(
        commands.once(
          create.requestId,
          create._tag,
          Effect.flatMap(
            Effect.all([validatePlacement(create), validateScope(create.scope ?? []), readNamedRealm(create)]),
            ([, scope, realmId]) =>
              createRitual({
                fallbacks: create.fallbacks,
                instruction: create.instruction,
                // The origin quest, when there is one, names the outpost the Ritual lives in (rituals, Creation).
                originMissionId: create.originMissionId ?? null,
                outpost: create.outpost ?? null,
                // The Outpost the Ritual's channel named by id, when it has no folder to name; the origin quest still wins.
                outpostId: create.outpostId ?? null,
                primary: create.primary,
                realmId,
                schedule: create.schedule,
                scope,
                title: create.title,
                workspacePath: create.workspacePath,
              }),
          ),
        ),
      ),
    // The deletion erases the Ritual's whole tree and posts its own follow-ups; no outer wrap, or it would nest.
    DeleteRitual: (given) => deleteRitual(given.ritualId),
    ListRituals: (given) => listRituals(given.realmId ?? null),
    ReadRitual: (read) => readRitual(read.missionId),
    RunRitual: (given) => commands.run(runRitual(given.ritualId)),
    UpdateRitual: (update) =>
      commands.run(
        Effect.flatMap(validateScope(update.scope ?? []), (scope) =>
          updateRitual({
            fallbacks: update.fallbacks,
            instruction: update.instruction,
            isOn: update.isOn,
            primary: update.primary,
            ritualId: update.ritualId,
            schedule: update.schedule,
            // Left out, the reviewed scope stays; given, it replaces it, and empty revokes it.
            ...(update.scope === undefined ? {} : { scope }),
            title: update.title,
          }),
        ),
      ),
  }) satisfies OwnerHandlers<
    "CreateRitual" | "DeleteRitual" | "ListRituals" | "ReadRitual" | "RunRitual" | "UpdateRitual"
  >;
