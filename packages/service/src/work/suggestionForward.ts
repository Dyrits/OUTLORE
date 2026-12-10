import type { Context } from "effect";
import { Effect } from "effect";
import { SqlClient, type SqlError } from "effect/sql";
import { HarnessTools } from "../harness/index.ts";
import { AccountsRoot } from "./accountsRoot.ts";
import { AttachmentsRoot } from "./attachments.ts";
import { changed, unchanged, type WithFollowUps } from "./followUps.ts";
import { forwardMessageToQuest, resolveForwardSource, validateForwardTargets } from "./forwarding.ts";
import { gatherWakes } from "./recordedWakes.ts";
import type { Resolution } from "./suggestionOutcomes.ts";
import type { ArgumentsOf } from "./threadTools.ts";

// Handles `forward_message` orchestration: direct forwarding to 1 quest or asking the owner among 2–3 quests (Tasks 34–35).

/** Outcome of `forward_message`: forwarded at once, refused, or settled through a choice card. */
export type Forwarded =
  | { readonly _tag: "Forwarded"; readonly missionId: string; readonly title: string }
  | { readonly _tag: "KeptHere" }
  | { readonly _tag: "NotAsked" }
  | { readonly _tag: "Refused"; readonly reason: string }
  | { readonly _tag: "Withdrawn" };

/** Callback into `Suggestions`'s ask-and-wait flow for a 2–3 quest forward choice card. */
export type AskForwardChoice = (
  threadId: string,
  missionId: string,
  text: string,
  title: string,
  matches: ReadonlyArray<string>,
  outpostPath: string | null,
  tier: null,
  isProposal: boolean,
  forwardMessageId: string,
) => Effect.Effect<Resolution | null, SqlError.SqlError>;

/** Builds the `Suggestions.forward` handler over the store, attachments root, and suggestion ask flow. */
export const makeForwardHandler = (
  sql: SqlClient.SqlClient,
  attachmentsRoot: string,
  ask: AskForwardChoice,
  services: { readonly accountsRoot: string; readonly harnessTools: Context.Service.Shape<typeof HarnessTools> },
): ((threadId: string, args: ArgumentsOf<"forward_message">) => Effect.Effect<WithFollowUps<Forwarded>>) =>
  Effect.fnUntraced(
    function* (threadId: string, args: ArgumentsOf<"forward_message">) {
      const source = yield* resolveForwardSource(threadId, args.message);
      if (source._tag === "Refused") return unchanged<Forwarded>({ _tag: "Refused", reason: source.reason });
      const validated = yield* validateForwardTargets(threadId, args.quests);
      if (validated._tag === "Refused") return unchanged<Forwarded>({ _tag: "Refused", reason: validated.reason });
      const { targets } = validated;
      if (targets.length === 1) {
        const single = targets[0];
        if (single === undefined)
          return unchanged<Forwarded>({ _tag: "Refused", reason: "Not forwarded: name a quest." });
        const done = yield* gatherWakes(
          sql.withTransaction(
            forwardMessageToQuest(threadId, source.messageId, single.missionId).pipe(
              Effect.provideService(HarnessTools, services.harnessTools),
              Effect.provideService(AccountsRoot, services.accountsRoot),
            ),
          ),
        ).pipe(Effect.catchTag("ServiceFailure", (failure) => Effect.succeed(failure.message)));
        if (typeof done === "string") return unchanged<Forwarded>({ _tag: "Refused", reason: done });
        return changed<Forwarded>(
          { _tag: "Forwarded", missionId: done.value.targetMissionId, title: done.value.targetTitle },
          { threadsToWake: done.threadsToWake },
        );
      }
      const [caller] = yield* sql<{
        missionId: string;
      }>`SELECT mission_id AS missionId FROM threads WHERE id = ${threadId}`;
      if (caller === undefined) return unchanged<Forwarded>({ _tag: "NotAsked" });
      const resolution = yield* ask(
        threadId,
        caller.missionId,
        source.text,
        "Forward message",
        targets.map((target) => target.missionId),
        null,
        null,
        false,
        source.messageId,
      );
      if (resolution === null) return unchanged<Forwarded>({ _tag: "NotAsked" });
      if (resolution.outcome === "KeptHere") return unchanged<Forwarded>({ _tag: "KeptHere" });
      if (resolution.outcome === "Withdrawn") return unchanged<Forwarded>({ _tag: "Withdrawn" });
      return unchanged<Forwarded>({
        _tag: "Forwarded",
        missionId: resolution.targetMissionId ?? "",
        title: resolution.targetTitle ?? "Quest",
      });
    },
    Effect.provideService(SqlClient.SqlClient, sql),
    Effect.provideService(AttachmentsRoot, attachmentsRoot),
    Effect.orDie,
  );
