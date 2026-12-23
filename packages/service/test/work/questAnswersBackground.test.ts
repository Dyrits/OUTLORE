import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "@effect/vitest";
import { defaultRealmId, type Message, type MissionDetail } from "@outlore/contracts";
import { Effect } from "effect";
import { afterEach } from "vitest";
import { BackgroundWork } from "../../src/command/backgroundWork.ts";
import { Commands } from "../../src/command/commands.ts";
import { changed } from "../../src/command/followUps.ts";
import { fakeHarnessLayer, serviceLayer } from "../../src/index.ts";
import { finishBackgroundWork } from "../../src/work/backgroundEnding.ts";
import { admitBackgroundWake } from "../../src/work/turnAdmission.ts";
import { completeTurn, recordTurnFailure } from "../../src/work/turns.ts";
import { call, open, read, settle, tool } from "../fixtures/service.ts";

const directories: string[] = [];
afterEach(() => {
  for (const directory of directories.splice(0)) rmSync(directory, { force: true, recursive: true });
});

const live = () => {
  const directory = mkdtempSync(join(tmpdir(), "outlore-quest-answers-bg-"));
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
    requestId: `start-bg-${++requestCount}`,
    text,
    workspacePath: null,
  });

const questAnswersIn = (messages: ReadonlyArray<Message>) =>
  messages.filter((message) => message.questAnswer !== undefined && message.questAnswer !== null);

const task = { command: "sleep 60", description: "Long check", id: "bg-1", kind: "bash" as const, output: null };

/** The turn that a finished background command wakes the thread for. */
const wake = Effect.fnUntraced(function* (threadId: string) {
  const turn = yield* admitBackgroundWake(threadId);
  if (turn === null || turn === "taken") throw new Error("Expected admitted background wake turn.");
  return turn;
});

/** Ends a wake turn on the thread's main run, completed or interrupted, with no report. */
const endWake = (threadId: string, turn: Effect.Success<ReturnType<typeof wake>>, isInterrupted: boolean) =>
  completeTurn(
    threadId,
    turn,
    {
      billing: "Unknown",
      context: null,
      contextWindow: null,
      cost: null,
      isInterrupted,
      sessionId: "session-1",
      usage: null,
    },
    {
      kind: "main",
      runKey: threadId,
      snapshot: [],
      threadId,
      turn: { turnId: turn.turnId, written: new Set<string>() },
    },
  );

/** Starts a quest whose first turn has replied and leaves it Waiting on a background command of its own. */
const startWaiting = Effect.fnUntraced(function* () {
  const backgroundWork = yield* BackgroundWork;
  const started = yield* start("wait 400");
  yield* settle(started.missionId, (detail) => detail.thread.state === "Underway");
  backgroundWork.set(started.threadId, [task], 100);
  yield* settle(
    started.missionId,
    (detail: MissionDetail) =>
      detail.thread.state === "Waiting" && detail.messages.some((message) => message.sender === "agent"),
  );
  return started;
});

const channelAnswers = Effect.fnUntraced(function* () {
  const borderlands = yield* call({ _tag: "ReadGuildmaster", channelId: null, realmId: defaultRealmId });
  return questAnswersIn((yield* read(borderlands.missionId)).messages);
});

/** The background command ends by itself, with no turn running. */
const endBackground = Effect.fnUntraced(function* (threadId: string) {
  const backgroundWork = yield* BackgroundWork;
  const commands = yield* Commands;
  backgroundWork.set(threadId, [], 200);
  yield* commands.run(
    finishBackgroundWork(threadId, 200, false, backgroundWork.has).pipe(Effect.as(changed(null, { topics: ["work"] }))),
  );
});

describe("posting quest answers when background work finishes", () => {
  it.live("posts the quest's answer when a reported errand's background wake finishes without reporting again", () =>
    Effect.gen(function* () {
      const backgroundWork = yield* BackgroundWork;
      const commands = yield* Commands;
      const started = yield* start("wait 600");
      yield* settle(started.missionId, (detail) => detail.thread.state === "Underway");

      // Errand reports in turn T while a background command is registered on it, deferring the channel answer.
      const report = `call report_result ${JSON.stringify({ journal: "done", result: "Errand done" })}`;
      const errand = yield* open(started.threadId, `${report}\nwait 300`);
      backgroundWork.set(errand.threadId, [task], 100);
      yield* settle(
        started.missionId,
        (detail: MissionDetail) =>
          detail.thread.state === "Waiting" &&
          detail.messages.filter((message) => message.sender === "agent").length >= 1 &&
          detail.threads.find((thread) => thread.id === errand.threadId)?.state === "Fulfilled",
      );

      const borderlands = yield* call({ _tag: "ReadGuildmaster", channelId: null, realmId: defaultRealmId });
      expect(questAnswersIn((yield* read(borderlands.missionId)).messages)).toHaveLength(0);

      // Background command finishes and wakes the errand for turn B, which completes without calling report_result again.
      backgroundWork.set(errand.threadId, [], 200);
      yield* commands.run(endWake(errand.threadId, yield* wake(errand.threadId), false));

      const answers = questAnswersIn((yield* read(borderlands.missionId)).messages);
      expect(answers).toHaveLength(1);
    }).pipe(Effect.provide(live())),
  );

  it.live("posts the quest's answer when background work ends normally without a wake turn", () =>
    Effect.gen(function* () {
      const started = yield* startWaiting();
      expect(yield* channelAnswers()).toHaveLength(0);

      yield* endBackground(started.threadId);

      expect((yield* read(started.missionId)).thread.state).toBe("Resting");
      expect(yield* channelAnswers()).toHaveLength(1);
    }).pipe(Effect.provide(live())),
  );

  it.live("posts no answer when the owner stops the quest's own thread and its background work with it", () =>
    Effect.gen(function* () {
      const started = yield* startWaiting();

      yield* call({ _tag: "StopThread", threadId: started.threadId });
      yield* settle(started.missionId, (detail) => detail.thread.state === "Resting");

      expect(yield* channelAnswers()).toHaveLength(0);
    }).pipe(Effect.provide(live())),
  );

  it.live("posts no answer when background work ends after the quest's turn was interrupted", () =>
    Effect.gen(function* () {
      const commands = yield* Commands;
      const started = yield* startWaiting();
      yield* commands.run(endWake(started.threadId, yield* wake(started.threadId), true));

      yield* endBackground(started.threadId);

      expect(yield* channelAnswers()).toHaveLength(0);
    }).pipe(Effect.provide(live())),
  );

  it.live("posts no answer when the harness process dies while a reporting errand's turn is ending", () =>
    Effect.gen(function* () {
      const backgroundWork = yield* BackgroundWork;
      const commands = yield* Commands;
      const started = yield* start("wait 600");
      yield* settle(started.missionId, (detail) => detail.thread.state === "Underway");
      const report = `call report_result ${JSON.stringify({ journal: "done", result: "Errand done" })}`;
      const errand = yield* open(started.threadId, `${report}\nwait 300`);
      backgroundWork.set(errand.threadId, [task], 100);
      yield* settle(
        started.missionId,
        (detail: MissionDetail) =>
          detail.thread.state === "Waiting" &&
          detail.threads.find((thread) => thread.id === errand.threadId)?.state === "Fulfilled",
      );
      // The errand's next turn reports again, with its command still registered.
      const turn = yield* wake(errand.threadId);
      yield* tool(errand.threadId, "report_result", { journal: "done", result: "Errand done again" });
      // The report wakes the quest, whose turn must be over for the errand's end to be what settles it.
      yield* settle(
        started.missionId,
        (detail: MissionDetail) =>
          detail.thread.state === "Waiting" &&
          detail.messages.some((message) => message.sender === "agent" && message.text.includes("done again")),
      );
      expect(yield* channelAnswers()).toHaveLength(0);
      // The process exits right after the turn's end first reads the work it left, so the registry empties under it.
      const dying = {
        ...backgroundWork,
        has: (id: string) => {
          const had = backgroundWork.has(id);
          if (id === errand.threadId) backgroundWork.clear(id);
          return had;
        },
      };

      yield* commands.run(endWake(errand.threadId, turn, false).pipe(Effect.provideService(BackgroundWork, dying)));

      expect(backgroundWork.has(errand.threadId)).toBe(false);
      expect(yield* channelAnswers()).toHaveLength(0);
    }).pipe(Effect.provide(live())),
  );

  it.live("posts no answer when a reported errand ends a turn after the quest's turn failed", () =>
    Effect.gen(function* () {
      const backgroundWork = yield* BackgroundWork;
      const commands = yield* Commands;
      const started = yield* start("wait 600");
      yield* settle(started.missionId, (detail) => detail.thread.state === "Underway");
      const report = `call report_result ${JSON.stringify({ journal: "done", result: "Errand done" })}`;
      const errand = yield* open(started.threadId, `${report}\nwait 300`);
      backgroundWork.set(errand.threadId, [task], 100);
      yield* settle(
        started.missionId,
        (detail: MissionDetail) =>
          detail.thread.state === "Waiting" &&
          detail.messages.some((message) => message.sender === "agent") &&
          detail.threads.find((thread) => thread.id === errand.threadId)?.state === "Fulfilled",
      );
      yield* commands.run(recordTurnFailure(started.threadId, yield* wake(started.threadId), "It broke.", false));

      backgroundWork.set(errand.threadId, [], 200);
      yield* commands.run(endWake(errand.threadId, yield* wake(errand.threadId), false));

      expect(yield* channelAnswers()).toHaveLength(0);
    }).pipe(Effect.provide(live())),
  );
});
