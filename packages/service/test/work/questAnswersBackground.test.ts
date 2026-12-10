import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "@effect/vitest";
import { defaultRealmId, type Message, type MissionDetail } from "@outlore/contracts";
import { Effect } from "effect";
import { SqlClient } from "effect/sql";
import { afterEach } from "vitest";
import { fakeHarnessLayer, serviceLayer } from "../../src/index.ts";
import { finishBackgroundWork } from "../../src/work/backgroundEnding.ts";
import { BackgroundWork } from "../../src/work/backgroundWork.ts";
import { Commands } from "../../src/work/commands.ts";
import { changed } from "../../src/work/followUps.ts";
import { admitBackgroundWake } from "../../src/work/turnAdmission.ts";
import { completeTurn } from "../../src/work/turns.ts";
import { call, open, read, settle } from "../fixtures/service.ts";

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

describe("posting quest answers when background work finishes", () => {
  it.live("posts the quest's answer when a reported errand's background wake finishes without reporting again", () =>
    Effect.gen(function* () {
      const backgroundWork = yield* BackgroundWork;
      const commands = yield* Commands;
      const sql = yield* SqlClient.SqlClient;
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
      const wakeTurn = yield* admitBackgroundWake(errand.threadId);
      if (wakeTurn === null || wakeTurn === "taken") throw new Error("Expected admitted background wake turn.");
      yield* commands.run(
        completeTurn(
          errand.threadId,
          wakeTurn,
          {
            billing: "Unknown",
            context: null,
            contextWindow: null,
            cost: null,
            isInterrupted: false,
            sessionId: "session-1",
            usage: null,
          },
          {
            kind: "main",
            runKey: errand.threadId,
            snapshot: [],
            threadId: errand.threadId,
            turn: { turnId: wakeTurn.turnId, written: new Set<string>() },
          },
        ),
      );
      expect(sql).toBeDefined();

      const answers = questAnswersIn((yield* read(borderlands.missionId)).messages);
      expect(answers).toHaveLength(1);
    }).pipe(Effect.provide(live())),
  );

  it.live("posts the quest's answer when background work ends normally without a wake turn", () =>
    Effect.gen(function* () {
      const backgroundWork = yield* BackgroundWork;
      const commands = yield* Commands;
      const started = yield* start("wait 400");
      yield* settle(started.missionId, (detail) => detail.thread.state === "Underway");
      backgroundWork.set(started.threadId, [task], 100);
      yield* settle(
        started.missionId,
        (detail: MissionDetail) =>
          detail.thread.state === "Waiting" &&
          detail.messages.filter((message) => message.sender === "agent").length >= 1,
      );

      const borderlands = yield* call({ _tag: "ReadGuildmaster", channelId: null, realmId: defaultRealmId });
      expect(questAnswersIn((yield* read(borderlands.missionId)).messages)).toHaveLength(0);

      // Background work clears cleanly (not abandoned) with no subsequent wake turn.
      backgroundWork.set(started.threadId, [], 200);
      yield* commands.run(
        finishBackgroundWork(started.threadId, 200, false, backgroundWork.has).pipe(
          Effect.as(changed(null, { topics: ["work"] })),
        ),
      );

      const after = yield* read(started.missionId);
      expect(after.thread.state).toBe("Resting");
      const answers = questAnswersIn((yield* read(borderlands.missionId)).messages);
      expect(answers).toHaveLength(1);
    }).pipe(Effect.provide(live())),
  );
});
