import type { Suggestion, SuggestionAnswer } from "@outlore/contracts";
import { Effect, Match } from "effect";
import { SqlClient } from "effect/sql";
import { invalid, notFound } from "../core/index.ts";
import { readChannelRealm } from "../quests/index.ts";
import { setCardBackups } from "./backups.ts";
import { forwardMessageToQuest } from "./forwarding.ts";
import { insertSuggestedMessage, latestTurnOf, readOwnerMessages } from "./messageProvenance.ts";
import { openMission, type Resolution } from "./suggestionOutcomes.ts";
import { openAside } from "./tree.ts";

// Carrying out the owner's answer to an off-topic suggestion (thread-tree): continue in a quest, keep as an aside, or open a new quest.

/** The message a quest the Chronicler proposed hangs from: its proposal, which a channel's card does not have. */
const readProposalAnchorId = Effect.fnUntraced(function* (suggestion: Suggestion) {
  const sql = yield* SqlClient.SqlClient;
  const [proposal] = yield* sql<{ messageId: string | null }>`
    SELECT proposal_message_id AS messageId FROM suggestions WHERE id = ${suggestion.id}`;
  return proposal?.messageId ?? null;
});

/**
 * The message a quest opened from a channel's card hangs from: the owner's message the asking turn read, unless it
 * already holds a quest. The card waits inside its turn's call, so the thread's latest turn is the one that asked; a
 * message steered into that turn while the card waits did not ask for it.
 */
const readChannelAnchorId = Effect.fnUntraced(function* ({ askedAt, threadId }: Suggestion) {
  const sql = yield* SqlClient.SqlClient;
  const [turn] = yield* sql<{ id: string | null }>`SELECT ${latestTurnOf(sql, threadId)} AS id`;
  if (turn?.id == null) return null;
  const read = yield* readOwnerMessages(threadId, turn.id);
  const messageId = read.filter((message) => message.sentAt <= askedAt).at(-1)?.id;
  if (messageId === undefined) return null;
  const held = yield* sql`SELECT id FROM threads WHERE anchor_message_id = ${messageId}`;
  return held.length === 0 ? messageId : null;
});

/** Carries out the owner's choice in the answer's transaction; the request's new home is then woken. */
export const carryOut = (suggestion: Suggestion, given: SuggestionAnswer) =>
  Match.valueTags(given, {
    Aside: Effect.fnUntraced(function* () {
      const sql = yield* SqlClient.SqlClient;
      if (suggestion.forwardMessageId != null) return yield* invalid("Choose a quest to forward to, or Keep it here.");
      if (suggestion.isFromGuildmaster)
        return yield* invalid("The assistant keeps no asides: continue in a quest or open a new one.");
      const { value: opened } = yield* openAside(suggestion.threadId, suggestion.text, suggestion.title);
      const [row] = yield* sql<{ title: string }>`SELECT title FROM threads WHERE id = ${opened.threadId}`;
      return {
        outcome: "KeptAsAside",
        targetMissionId: null,
        targetThreadId: opened.threadId,
        targetTitle: row?.title ?? suggestion.title,
      } satisfies Resolution;
    }),
    Continue: Effect.fnUntraced(function* ({ missionId }) {
      const sql = yield* SqlClient.SqlClient;
      if (!suggestion.matches.some((match) => match.missionId === missionId))
        return yield* invalid("That mission was not offered for this message.");
      // A forward choice card forwards the owner's own message verbatim (text and files), never as a suggested message.
      if (suggestion.forwardMessageId != null) {
        const forwarded = yield* forwardMessageToQuest(suggestion.threadId, suggestion.forwardMessageId, missionId);
        return {
          outcome: "Continued",
          targetMissionId: forwarded.targetMissionId,
          targetThreadId: forwarded.targetThreadId,
          targetTitle: forwarded.targetTitle,
        } satisfies Resolution;
      }
      const [mission] = yield* sql<{ title: string; topThreadId: string }>`
          SELECT title, top_thread_id AS topThreadId FROM missions WHERE id = ${missionId}`;
      if (mission === undefined) return yield* notFound("No such mission.");
      yield* insertSuggestedMessage(mission.topThreadId, suggestion.text, true);
      return {
        outcome: "Continued",
        targetMissionId: missionId,
        targetThreadId: mission.topThreadId,
        targetTitle: mission.title,
      } satisfies Resolution;
    }),
    KeepHere: Effect.fnUntraced(function* () {
      if (suggestion.forwardMessageId == null)
        return yield* invalid("Only a forward choice can be kept in this conversation.");
      return {
        outcome: "KeptHere",
        targetMissionId: null,
        targetThreadId: null,
        targetTitle: null,
      } satisfies Resolution;
    }),
    NewMission: Effect.fnUntraced(function* (chosen) {
      if (suggestion.forwardMessageId != null) return yield* invalid("Choose a quest to forward to, or Keep it here.");
      const sql = yield* SqlClient.SqlClient;
      // The outpost the owner chose on the card (null for the Borderlands) over the one proposed.
      const [source] = yield* sql<{ channel: string | null; outpostId: string | null }>`
        SELECT m.chronicler_channel AS channel, t.workspace_id AS outpostId
        FROM threads t JOIN missions m ON m.id = t.mission_id WHERE t.id = ${suggestion.threadId}`;
      const isChannel = source?.channel != null;
      const channelRealmId = yield* readChannelRealm(suggestion.threadId);
      const outpostId =
        chosen.outpostId !== undefined
          ? chosen.outpostId
          : chosen.outpostPath === undefined && isChannel
            ? source.outpostId
            : undefined;
      const chosenPath =
        outpostId !== undefined ? null : chosen.outpostPath === undefined ? suggestion.outpostPath : chosen.outpostPath;
      if (chosenPath !== null && (yield* sql`SELECT id FROM workspaces WHERE path = ${chosenPath}`).length === 0)
        return yield* invalid("No outpost is tied to that folder.");
      const anchorId = !suggestion.isFromGuildmaster
        ? null
        : isChannel
          ? yield* readChannelAnchorId(suggestion)
          : yield* readProposalAnchorId(suggestion);
      // Left out, the harness and account are the suggesting thread's, as Open as new mission prefills them.
      return yield* openMission({
        anchor: anchorId === null ? null : { isMovedToChannel: isChannel, messageId: anchorId },
        choice: {
          accountId:
            chosen.harness === undefined && chosen.accountId === undefined ? suggestion.accountId : chosen.accountId,
          effort: chosen.effort,
          harness: chosen.harness ?? suggestion.harness,
          model: chosen.model,
        },
        isOpenedByGuildmaster: suggestion.isFromGuildmaster && !isChannel,
        ...(outpostId === undefined ? {} : { outpostId }),
        realmId: outpostId === null ? channelRealmId : null,
        text: suggestion.text,
        title: suggestion.title,
        workspacePath: chosenPath,
      }).pipe(Effect.tap((opened) => setCardBackups(opened.targetThreadId, chosen.backups)));
    }),
  });
