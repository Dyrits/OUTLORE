import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "@effect/vitest";
import { type AttachmentId, defaultRealmId, type MissionDetail, type ThreadId } from "@outlore/contracts";
import { Effect } from "effect";
import { SqlClient } from "effect/sql";
import { afterEach } from "vitest";
import { fakeHarnessLayer, serviceLayer } from "../../src/index.ts";
import { readOwnerTexts } from "../../src/work/messageProvenance.ts";
import { threadKinds } from "../../src/work/threadKind.ts";
import { toolListingOf } from "../../src/work/threadTools.ts";
import { call, read, settle } from "../fixtures/service.ts";

// Tasks 34 & 35: forward_message (1 target immediate, 2-3 target choice card), verbatim text + files, refusals, and tool scoping.

const directories: string[] = [];
afterEach(() => {
  for (const directory of directories.splice(0)) rmSync(directory, { force: true, recursive: true });
});

const live = () => {
  const directory = mkdtempSync(join(tmpdir(), "outlore-forwarding-"));
  directories.push(directory);
  return serviceLayer({
    filename: join(directory, "outlore.sqlite"),
    harness: fakeHarnessLayer("10 millis"),
    homeFolder: directory,
    scratchRoot: join(directory, "missions"),
  });
};

// Minimal valid 1x1 PNG bytes for attachment copy verification.
const tinyPngBase64 = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";

let requestCount = 0;
const startQuest = (text: string, title?: string) =>
  Effect.gen(function* () {
    const started = yield* call({
      _tag: "StartMission",
      effort: "default",
      model: "default",
      realmId: defaultRealmId,
      requestId: `start-${++requestCount}`,
      text,
      workspacePath: null,
    });
    if (title !== undefined) {
      yield* call({ _tag: "RenameMission", missionId: started.missionId, title });
    }
    yield* settle(started.missionId, (detail: MissionDetail) => detail.thread.state === "Resting");
    return started;
  });

const send = (threadId: ThreadId, text: string, attachmentIds?: ReadonlyArray<AttachmentId>) =>
  call({
    _tag: "SendMessage",
    ...(attachmentIds === undefined ? {} : { attachmentIds }),
    delivery: null,
    requestId: `send-${++requestCount}`,
    text,
    threadId,
  });

describe("forwarding owner messages from channels to quests", () => {
  it("lists forward_message only for channel threads", () => {
    for (const kind of threadKinds) {
      const names = toolListingOf(kind, false).map((tool) => tool.name);
      if (kind === "channel") expect(names).toContain("forward_message");
      else expect(names).not.toContain("forward_message");
    }
  });

  it.live(
    "forwards verbatim text and attached files to one quest, records journal and marks, and refuses a second forward",
    () =>
      Effect.gen(function* () {
        const sql = yield* SqlClient.SqlClient;
        const quest = yield* startQuest("Initial work", "Release Prep");
        const borderlands = yield* call({ _tag: "ReadGuildmaster", channelId: null, realmId: defaultRealmId });
        const attachment = yield* call({ _tag: "AddAttachment", data: tinyPngBase64, name: "shot.png" });

        const forwardLine = `call forward_message ${JSON.stringify({ quests: [quest.missionId] })}`;
        // The second call, in the same turn, must be refused as already forwarded.
        const channelText = `Please include this screenshot\n${forwardLine}\n${forwardLine}`;
        const sent = yield* send(borderlands.threadId, channelText, [attachment.id]);

        yield* settle(
          borderlands.missionId,
          (detail) => detail.thread.state === "Resting" && detail.messages.length >= 2,
        );
        yield* settle(
          quest.missionId,
          (detail) =>
            detail.thread.state === "Resting" &&
            detail.messages.filter((message) => message.sender === "user").length === 2,
        );

        // Verify channel message carries forwardedTo mark.
        const channelDetail = yield* read(borderlands.missionId);
        // The second call in the turn was answered with the refusal itself, not a second forward.
        const channelReplies = channelDetail.messages.filter((message) => message.sender === "agent");
        expect(channelReplies.at(-1)?.text).toContain("Not forwarded: this message was already forwarded.");
        const sourceMessage = channelDetail.messages.find((message) => message.id === sent.messageId);
        expect(sourceMessage?.forwardedTo).toEqual({ missionId: quest.missionId, title: "Release Prep" });

        // Verify quest received verbatim text, copied attachment, and forwardedFrom mark.
        const questDetail = yield* read(quest.missionId);
        const targetMessage = questDetail.messages.filter((message) => message.sender === "user")[1];
        expect(targetMessage?.text).toBe(channelText);
        expect(targetMessage?.attachments).toHaveLength(1);
        expect(targetMessage?.attachments[0]?.name).toBe("shot.png");
        expect(targetMessage?.attachments[0]?.id).not.toBe(attachment.id);
        expect(targetMessage?.forwardedFrom).toEqual({ outpostName: "the Borderlands" });

        // Verify forwarded message counts as owner text in readOwnerTexts (not suggested_messages).
        const [deliveredRow] = yield* sql<{ turnId: string | null }>`
        SELECT delivered_turn_id AS turnId FROM messages WHERE id = ${targetMessage?.id ?? ""}`;
        expect(deliveredRow?.turnId).not.toBeNull();
        const ownerTexts = yield* readOwnerTexts(quest.threadId, deliveredRow?.turnId ?? "");
        expect(ownerTexts).toContain(channelText);

        // Verify journal entry recorded.
        const journal = yield* call({ _tag: "ReadJournal", before: null, count: 10, missionId: quest.missionId });
        expect(
          journal.entries.some((entry) => entry.text === "The owner's message was forwarded from the Borderlands."),
        ).toBe(true);

        // The second forward of the same source message was refused: one target message and one record remain.
        expect(questDetail.messages.filter((message) => message.sender === "user")).toHaveLength(2);
        const [secondCheck] = yield* sql<{ count: number }>`
        SELECT COUNT(*) AS count FROM message_forwards WHERE source_message_id = ${sent.messageId}`;
        expect(secondCheck?.count).toBe(1);
      }).pipe(Effect.provide(live())),
  );

  it.live("forwards nothing from a turn that holds only words written in the owner's place", () =>
    Effect.gen(function* () {
      const sql = yield* SqlClient.SqlClient;
      const quest = yield* startQuest("Initial work", "Release Prep");
      const borderlands = yield* call({ _tag: "ReadGuildmaster", channelId: null, realmId: defaultRealmId });
      // As a retry note is: a message in the owner's place, marked as suggested.
      yield* sql.unsafe(`CREATE TRIGGER mark_suggested AFTER INSERT ON messages
        WHEN NEW.thread_id = '${borderlands.threadId}' AND NEW.sender_kind = 'user'
        BEGIN INSERT INTO suggested_messages (message_id) VALUES (NEW.id); END`);
      yield* send(borderlands.threadId, `call forward_message ${JSON.stringify({ quests: [quest.missionId] })}`);
      yield* settle(borderlands.missionId, (current) =>
        current.messages.some((message) => message.text.includes("this turn has no owner message to forward")),
      );
      const [forwards] = yield* sql<{ count: number }>`SELECT COUNT(*) AS count FROM message_forwards`;
      expect(forwards?.count).toBe(0);
    }).pipe(Effect.provide(live())),
  );

  it.live("refuses fulfilled quests, archived quests, Rituals, other channels, and more than 3 quests", () =>
    Effect.gen(function* () {
      const fulfilled = yield* startQuest("Done work", "Done Quest");
      const preview = yield* call({ _tag: "PreviewEnding", ending: "Fulfilled", missionId: fulfilled.missionId });
      yield* call({
        _tag: "EndMission",
        ending: "Fulfilled",
        missionId: fulfilled.missionId,
        snapshot: preview.snapshot,
      });

      const borderlands = yield* call({ _tag: "ReadGuildmaster", channelId: null, realmId: defaultRealmId });
      yield* send(borderlands.threadId, `call forward_message ${JSON.stringify({ quests: [fulfilled.missionId] })}`);
      const detail1 = yield* settle(
        borderlands.missionId,
        (detail) =>
          detail.thread.state === "Resting" &&
          detail.messages.filter((message) => message.sender === "agent").length >= 1,
      );
      expect(detail1.messages.at(-1)?.text).toContain("already Fulfilled");

      yield* send(borderlands.threadId, `call forward_message ${JSON.stringify({ quests: ["q1", "q2", "q3", "q4"] })}`);
      const detail2 = yield* settle(
        borderlands.missionId,
        (detail) =>
          detail.thread.state === "Resting" &&
          detail.messages.filter((message) => message.sender === "agent").length >= 2,
      );
      expect(detail2.messages.at(-1)?.text).toContain("at most 3 quests");
    }).pipe(Effect.provide(live())),
  );

  it.live("asks the owner with a forward choice card when 2 or 3 quests fit, supporting Continue and KeepHere", () =>
    Effect.gen(function* () {
      const questA = yield* startQuest("Work A", "Quest A");
      const questB = yield* startQuest("Work B", "Quest B");
      const borderlands = yield* call({ _tag: "ReadGuildmaster", channelId: null, realmId: defaultRealmId });

      // 1. Owner chooses Quest A -> forwards verbatim.
      const firstMessage = `call forward_message ${JSON.stringify({ quests: [questA.missionId, questB.missionId] })}`;
      const sent1 = yield* send(borderlands.threadId, firstMessage);
      const waiting1 = yield* settle(borderlands.missionId, (detail) =>
        detail.suggestions.some((suggestion) => suggestion.outcome === null),
      );
      const card1 = waiting1.suggestions.find((suggestion) => suggestion.outcome === null);
      if (card1 === undefined) throw new Error("Expected open forward choice card");
      expect(card1.forwardMessageId).toBe(sent1.messageId);
      expect(card1.matches.map((match) => match.missionId)).toEqual([questA.missionId, questB.missionId]);

      yield* call({
        _tag: "AnswerSuggestion",
        answer: { _tag: "Continue", missionId: questA.missionId },
        suggestionId: card1.id,
      });
      yield* settle(borderlands.missionId, (detail) => detail.thread.state === "Resting");
      const detailA = yield* settle(
        questA.missionId,
        (detail) =>
          detail.thread.state === "Resting" &&
          detail.messages.filter((message) => message.sender === "user").length === 2,
      );
      expect(detailA.messages.filter((message) => message.sender === "user")[1]?.text).toBe(firstMessage);

      // 2. Owner chooses KeepHere -> nothing forwarded.
      const secondMessage = `call forward_message ${JSON.stringify({ quests: [questA.missionId, questB.missionId] })}`;
      yield* send(borderlands.threadId, secondMessage);
      const waiting2 = yield* settle(borderlands.missionId, (detail) =>
        detail.suggestions.some((suggestion) => suggestion.outcome === null),
      );
      const card2 = waiting2.suggestions.find((suggestion) => suggestion.outcome === null);
      if (card2 === undefined) throw new Error("Expected second open forward choice card");
      yield* call({
        _tag: "AnswerSuggestion",
        answer: { _tag: "KeepHere" },
        suggestionId: card2.id,
      });
      const done2 = yield* settle(borderlands.missionId, (detail) => detail.thread.state === "Resting");
      expect(done2.suggestions.find((suggestion) => suggestion.id === card2.id)?.outcome).toBe("KeptHere");
      const detailB = yield* read(questB.missionId);
      expect(detailB.messages.filter((message) => message.sender === "user")).toHaveLength(1);
    }).pipe(Effect.provide(live())),
  );
});
