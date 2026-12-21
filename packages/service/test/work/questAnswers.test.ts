import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "@effect/vitest";
import { defaultRealmId, type Message, type MissionDetail, type ThreadId } from "@outlore/contracts";
import { Effect } from "effect";
import { SqlClient } from "effect/sql";
import { afterEach } from "vitest";
import { fakeHarnessLayer, serviceLayer } from "../../src/index.ts";
import { readConversationSoFar } from "../../src/work/handover.ts";
import { readOwnerTexts } from "../../src/work/messageProvenance.ts";
import {
  answerExcerptOf,
  markQuestAnswersRead,
  questAnswersHeading,
  readUnreadQuestAnswers,
  releaseQuestAnswers,
} from "../../src/work/questAnswers.ts";
import { call, open, read, settle } from "../fixtures/service.ts";

// Tasks 29 & 30: settled quest answers posted once to the channel, read-mark sync, and channel Companion context.

const directories: string[] = [];
afterEach(() => {
  for (const directory of directories.splice(0)) rmSync(directory, { force: true, recursive: true });
});

const live = () => {
  const directory = mkdtempSync(join(tmpdir(), "outlore-quest-answers-"));
  directories.push(directory);
  return serviceLayer({
    filename: join(directory, "outlore.sqlite"),
    harness: fakeHarnessLayer("10 millis"),
    homeFolder: directory,
    scratchRoot: join(directory, "missions"),
  });
};

let requestCount = 0;
const start = (text: string) =>
  call({
    _tag: "StartMission",
    effort: "default",
    model: "default",
    realmId: defaultRealmId,
    requestId: `start-${++requestCount}`,
    text,
    workspacePath: null,
  });

const send = (threadId: ThreadId, text: string, delivery: "Steer" | "Queue" | null = null) =>
  call({ _tag: "SendMessage", delivery, requestId: `send-${++requestCount}`, text, threadId });

const isRestingWithReplies = (count: number) => (detail: MissionDetail) =>
  detail.thread.state === "Resting" && detail.messages.filter((message) => message.sender === "agent").length >= count;

const questAnswersIn = (messages: ReadonlyArray<Message>) =>
  messages.filter((message) => message.questAnswer !== undefined && message.questAnswer !== null);

describe("posting settled quest answers to the channel", () => {
  it.live(
    "posts one answer on a plain turn, wakes the channel once with it, and names follow-ups with an excerpt",
    () =>
      Effect.gen(function* () {
        const started = yield* start("First question");
        yield* call({ _tag: "RenameMission", missionId: started.missionId, title: "Alpha Quest" });
        yield* settle(started.missionId, isRestingWithReplies(1));

        const borderlands = yield* call({ _tag: "ReadGuildmaster", channelId: null, realmId: defaultRealmId });
        const channelDetail = yield* read(borderlands.missionId);
        const answers = questAnswersIn(channelDetail.messages);
        expect(answers).toHaveLength(1);
        expect(answers[0]).toMatchObject({
          questAnswer: { answers: null, missionId: started.missionId, title: "Alpha Quest" },
          sender: "thread",
          text: "Echo: First question",
        });
        // The answer wakes the channel's assistant once, which reads it in that turn.
        yield* settle(borderlands.missionId, isRestingWithReplies(1));
        yield* Effect.sleep("200 millis");
        const woken = (yield* read(borderlands.missionId)).messages.filter((message) => message.sender === "agent");
        expect(woken).toHaveLength(1);
        expect(woken[0]?.text).toContain(questAnswersHeading);

        // Marking the channel read advances the quest's read mark so it is no longer unread in Inbox.
        yield* call({ _tag: "MarkThreadRead", threadId: borderlands.threadId });
        const inbox = yield* call({ _tag: "ReadInbox", realmId: defaultRealmId });
        expect(inbox.rows.filter((row) => row.missionId === started.missionId && row.kind === "Unread")).toEqual([]);

        // Follow-up in the quest posts a second answer naming the follow-up message.
        const followUp = yield* send(started.threadId, "Second question line one\nline two");
        yield* settle(started.missionId, isRestingWithReplies(2));

        const afterFollowUp = yield* read(borderlands.missionId);
        const allAnswers = questAnswersIn(afterFollowUp.messages);
        expect(allAnswers).toHaveLength(2);
        expect(allAnswers[1]).toMatchObject({
          questAnswer: {
            answers: { excerpt: "Second question line one", messageId: followUp.messageId },
            missionId: started.missionId,
            title: "Alpha Quest",
          },
          text: "Echo: Second question line one\nline two",
        });
      }).pipe(Effect.provide(live())),
  );

  it.live("waits for a queued follow-up and posts once covering both requests", () =>
    Effect.gen(function* () {
      const started = yield* start("wait 400");
      yield* settle(started.missionId, (detail) => detail.thread.state === "Underway");
      yield* send(started.threadId, "Queued follow-up", "Queue");
      yield* settle(started.missionId, isRestingWithReplies(2));

      const borderlands = yield* call({ _tag: "ReadGuildmaster", channelId: null, realmId: defaultRealmId });
      const answers = questAnswersIn((yield* read(borderlands.missionId)).messages);
      expect(answers).toHaveLength(1);
      expect(answers[0]?.text).toBe("Echo: Queued follow-up");
    }).pipe(Effect.provide(live())),
  );

  it.live("does not post when interrupted or failed, and posts once after a successful retry", () =>
    Effect.gen(function* () {
      const stopped = yield* start("wait 1200");
      yield* settle(stopped.missionId, (detail) => detail.thread.state === "Underway");
      yield* call({ _tag: "InterruptThread", threadId: stopped.threadId });
      yield* settle(stopped.missionId, (detail) => detail.thread.state === "Resting");

      const failed = yield* start("fail claude boom");
      yield* settle(failed.missionId, (detail) => detail.thread.state === "Failed");

      const borderlands = yield* call({ _tag: "ReadGuildmaster", channelId: null, realmId: defaultRealmId });
      expect(questAnswersIn((yield* read(borderlands.missionId)).messages)).toHaveLength(0);

      // Switching to another harness and retrying after failure succeeds and posts one answer.
      yield* call({
        _tag: "ChangeThreadRunner",
        accountId: null,
        effort: "default",
        harness: "codex",
        model: "default",
        threadId: failed.threadId,
      });
      yield* call({ _tag: "RetryThread", threadId: failed.threadId });
      yield* settle(failed.missionId, isRestingWithReplies(1));
      const answers = questAnswersIn((yield* read(borderlands.missionId)).messages);
      expect(answers).toHaveLength(1);
      expect(answers[0]?.text).toBe("Echo: fail claude boom");
    }).pipe(Effect.provide(live())),
  );

  it.live("posts nothing when SetQuestAnswers is switched off", () =>
    Effect.gen(function* () {
      const started = yield* start("wait 400");
      yield* call({ _tag: "SetQuestAnswers", isOn: false, missionId: started.missionId });
      yield* settle(started.missionId, isRestingWithReplies(1));

      const detail = yield* read(started.missionId);
      expect(detail.mission.isAnsweringChannel).toBe(false);

      const borderlands = yield* call({ _tag: "ReadGuildmaster", channelId: null, realmId: defaultRealmId });
      expect(questAnswersIn((yield* read(borderlands.missionId)).messages)).toHaveLength(0);
    }).pipe(Effect.provide(live())),
  );

  it.live("waits for an errand to report before posting the quest's settled answer", () =>
    Effect.gen(function* () {
      const errandPrompt = `call report_result ${JSON.stringify({ journal: "nothing to record", result: "Errand done" })}`;
      const toolCall = `call open_thread ${JSON.stringify({ request: errandPrompt, title: "Subtask" })}`;
      const started = yield* start(toolCall);
      yield* settle(
        started.missionId,
        (detail) =>
          detail.thread.state === "Resting" &&
          detail.threads.length === 2 &&
          detail.messages.filter((message) => message.sender === "agent").length >= 2,
      );

      const borderlands = yield* call({ _tag: "ReadGuildmaster", channelId: null, realmId: defaultRealmId });
      const answers = questAnswersIn((yield* read(borderlands.missionId)).messages);
      expect(answers).toHaveLength(1);
    }).pipe(Effect.provide(live())),
  );

  it.live("posts the quest's answer once when an errand that reported ends its turn after the quest replied", () =>
    Effect.gen(function* () {
      const started = yield* start("wait 600");
      yield* settle(started.missionId, (detail) => detail.thread.state === "Underway");
      // The errand reports at once, waking the quest, and its own turn ends well after the quest has replied.
      const report = `call report_result ${JSON.stringify({ journal: "done", result: "Errand done" })}`;
      const errand = yield* open(started.threadId, `${report}\nwait 1500`);
      // Fulfilled is written when the errand's turn ends.
      const quest = yield* settle(
        started.missionId,
        (detail) =>
          isRestingWithReplies(1)(detail) &&
          detail.threads.find((thread) => thread.id === errand.threadId)?.state === "Fulfilled",
      );
      const borderlands = yield* call({ _tag: "ReadGuildmaster", channelId: null, realmId: defaultRealmId });
      const answers = questAnswersIn((yield* read(borderlands.missionId)).messages);
      expect(answers).toHaveLength(1);
      expect(answers[0]?.text).toBe(quest.messages.filter((message) => message.sender === "agent").at(-1)?.text);
    }).pipe(Effect.provide(live())),
  );
});

/** Stops the channel's conversation, so answers wait unread for a test to read them itself. */
const muteChannel = Effect.gen(function* () {
  const channel = yield* call({ _tag: "ReadGuildmaster", channelId: null, realmId: defaultRealmId });
  const sql = yield* SqlClient.SqlClient;
  yield* sql`UPDATE threads SET state = 'Stopped' WHERE id = ${channel.threadId}`;
  return channel;
});

describe("channel Companion reading quest answers", () => {
  it.live("takes an answer that arrives during a turn in the next one", () =>
    Effect.gen(function* () {
      const channel = yield* call({ _tag: "ReadGuildmaster", channelId: null, realmId: defaultRealmId });
      yield* send(channel.threadId, "wait 600");
      yield* settle(channel.missionId, (detail) => detail.thread.state === "Underway");
      yield* start("First question");
      const detail = yield* settle(channel.missionId, isRestingWithReplies(2));
      expect(detail.messages.filter((message) => message.sender === "agent").at(-1)?.text).toContain(
        "Echo: First question",
      );
    }).pipe(Effect.provide(live())),
  );

  it.live(
    "feeds unread answers once under the exact heading, releases on failure, clips long text, excludes from readOwnerTexts, and labels replayed history",
    () =>
      Effect.gen(function* () {
        const sql = yield* SqlClient.SqlClient;
        const longText = "A".repeat(4_500);
        yield* muteChannel;
        const started = yield* start(longText);
        yield* call({ _tag: "RenameMission", missionId: started.missionId, title: "Long Quest" });
        yield* settle(started.missionId, isRestingWithReplies(1));

        const borderlands = yield* call({ _tag: "ReadGuildmaster", channelId: null, realmId: defaultRealmId });
        const firstRead = yield* readUnreadQuestAnswers(borderlands.threadId);
        expect(firstRead.ids).toHaveLength(1);
        expect(firstRead.text).toContain(questAnswersHeading);
        expect(firstRead.text).toContain(`Quest "Long Quest" (id ${started.missionId}):`);
        expect(firstRead.text).toContain("[cut: read the rest in the quest]");

        // Mark read for turn-1, then verify second read is empty.
        yield* markQuestAnswersRead(firstRead.ids, "turn-1");
        const secondRead = yield* readUnreadQuestAnswers(borderlands.threadId);
        expect(secondRead.ids).toEqual([]);
        expect(secondRead.text).toBe("");

        // Verify replayed history labels the quest answer as Quest "Long Quest", never You or The owner.
        const history = yield* readConversationSoFar(borderlands.threadId, "turn-2", "default");
        expect(history).toContain('Quest "Long Quest":');
        expect(history).not.toContain("You: Echo:");
        expect(history).not.toContain("The owner: Echo:");

        // Verify quest answer is absent from readOwnerTexts.
        const ownerTexts = yield* readOwnerTexts(borderlands.threadId, "turn-1");
        expect(ownerTexts).toEqual([]);

        // Release on failed turn: answer becomes unread again.
        yield* releaseQuestAnswers("turn-1");
        const afterRelease = yield* readUnreadQuestAnswers(borderlands.threadId);
        expect(afterRelease.ids).toHaveLength(1);

        // Verify excerpt helper clips at 90 characters.
        expect(answerExcerptOf("x".repeat(120)).length).toBe(90);
        expect(sql).toBeDefined();
      }).pipe(Effect.provide(live())),
  );
  it.live("gives the answers a turn cut off by a restart had read to the channel's next turn", () => {
    const directory = mkdtempSync(join(tmpdir(), "outlore-quest-answers-"));
    directories.push(directory);
    const open = () =>
      serviceLayer({
        filename: join(directory, "outlore.sqlite"),
        harness: fakeHarnessLayer("10 millis"),
        homeFolder: directory,
        scratchRoot: join(directory, "missions"),
      });
    return Effect.gen(function* () {
      const channel = yield* Effect.gen(function* () {
        const muted = yield* muteChannel;
        const started = yield* start("First question");
        yield* settle(started.missionId, isRestingWithReplies(1));
        const borderlands = yield* call({ _tag: "ReadGuildmaster", channelId: null, realmId: defaultRealmId });
        // The channel's turn reads the answer, then Outlore stops before the turn ends.
        const sql = yield* SqlClient.SqlClient;
        yield* sql`UPDATE threads SET state = 'Resting' WHERE id = ${muted.threadId}`;
        yield* send(borderlands.threadId, "wait 5000");
        yield* settle(borderlands.missionId, (detail) => detail.thread.state === "Underway");
        const [marked] = yield* sql<{ count: number }>`
          SELECT COUNT(*) AS count FROM quest_answers WHERE read_turn_id IS NOT NULL`;
        expect(marked?.count).toBe(1);
        return borderlands;
      }).pipe(Effect.provide(open()));
      yield* Effect.gen(function* () {
        const unread = yield* readUnreadQuestAnswers(channel.threadId);
        expect(unread.ids).toHaveLength(1);
      }).pipe(Effect.provide(open()));
    });
  });

  it.live("marks read only the answers the 12,000-character budget let through", () =>
    Effect.gen(function* () {
      const missions: Array<string> = [];
      yield* muteChannel;
      for (let index = 0; index < 6; index++) {
        const started = yield* start("B".repeat(4_500));
        missions.push(started.missionId);
        yield* settle(started.missionId, isRestingWithReplies(1));
      }
      const borderlands = yield* call({ _tag: "ReadGuildmaster", channelId: null, realmId: defaultRealmId });
      const read = yield* readUnreadQuestAnswers(borderlands.threadId);
      // The newest answers fit; the older ones stay unread for a later turn instead of being marked read unseen.
      expect(read.ids.length).toBeGreaterThan(0);
      expect(read.ids.length).toBeLessThan(6);
      yield* markQuestAnswersRead(read.ids, "turn-1");
      const later = yield* readUnreadQuestAnswers(borderlands.threadId);
      // What was left out is still delivered, and nothing is delivered twice.
      expect(later.ids.length).toBeGreaterThan(0);
      expect(later.ids.some((id) => read.ids.includes(id))).toBe(false);
      expect(missions).toHaveLength(6);
    }).pipe(Effect.provide(live())),
  );
});
