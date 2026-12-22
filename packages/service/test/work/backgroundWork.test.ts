import { describe, expect, it } from "@effect/vitest";
import { RealmId } from "@outlore/contracts";
import { Effect } from "effect";
import { withClaude } from "../fixtures/claude.ts";
import { call, read, settle, startMission } from "../fixtures/service.ts";
import { idleWith } from "../fixtures/standIns.ts";

/** The stand-in Claude Code's process id, which each of its replies names. */
const pidOf = (text: string) => Number(/pid (\d+)/.exec(text)?.[1]);

const isAlive = (pid: number) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};

describe("background commands keep a quest Waiting and delay channel answers (Task 41)", () => {
  it.live(
    "holds Waiting with background task details and posts the channel answer only after the wake finishes",
    () => {
      const { layer } = withClaude();
      return Effect.gen(function* () {
        const started = yield* startMission({ effort: "low", model: "haiku", text: "background 450" });
        const waiting = yield* settle(
          started.missionId,
          (detail) =>
            detail.thread.state === "Waiting" &&
            detail.messages.filter((message) => message.sender === "agent").length >= 1,
        );
        expect(waiting.background).toEqual([
          expect.objectContaining({
            command: "sleep 6 && echo done",
            description: "Sleep",
            id: "bg1",
            output: null,
            threadId: started.threadId,
          }),
        ]);
        const channelRef = yield* call({
          _tag: "ReadGuildmaster",
          channelId: null,
          realmId: RealmId.make("iskios"),
        });
        const channelWhileWaiting = yield* read(channelRef.missionId);
        expect(channelWhileWaiting.messages.filter((message) => message.questAnswer != null)).toEqual([]);

        const done = yield* settle(started.missionId, idleWith(2));
        expect(done.thread.state).toBe("Resting");
        expect(done.background).toEqual([]);
        const channelAfterWake = yield* read(channelRef.missionId);
        const answers = channelAfterWake.messages.filter((message) => message.questAnswer != null);
        expect(answers).toHaveLength(1);
        expect(answers[0]?.text).toMatch(/^Woken 2 .* after the background command$/);
      }).pipe(Effect.provide(layer));
    },
  );

  it.live(
    "records an abandoned line and posts nothing to the channel when an idle process closes with tasks left",
    () => {
      const { layer } = withClaude({ backgroundHold: "120 millis", idleTimeout: "80 millis" });
      return Effect.gen(function* () {
        const started = yield* startMission({ effort: "low", model: "haiku", text: "background 5000" });
        yield* settle(
          started.missionId,
          (detail) =>
            detail.thread.state === "Waiting" &&
            detail.messages.filter((message) => message.sender === "agent").length >= 1,
        );
        const abandoned = yield* settle(
          started.missionId,
          (detail) =>
            detail.thread.state === "Resting" &&
            detail.handovers.some((line) => line.text === "Background work was abandoned."),
        );
        expect(abandoned.background).toEqual([]);
        const channelRef = yield* call({
          _tag: "ReadGuildmaster",
          channelId: null,
          realmId: RealmId.make("iskios"),
        });
        const channel = yield* read(channelRef.missionId);
        expect(channel.messages.filter((message) => message.questAnswer != null)).toEqual([]);
      }).pipe(Effect.provide(layer));
    },
  );

  it.live("records an abandoned line and relaxes Waiting when an idle process exits on its own", () => {
    const { layer } = withClaude();
    return Effect.gen(function* () {
      const started = yield* startMission({ effort: "low", model: "haiku", text: "background 60000" });
      const waiting = yield* settle(
        started.missionId,
        (detail) =>
          detail.thread.state === "Waiting" &&
          detail.messages.filter((message) => message.sender === "agent").length >= 1,
      );
      const reply = waiting.messages.find((message) => message.sender === "agent")?.text ?? "";
      yield* Effect.sync(() => process.kill(pidOf(reply), "SIGKILL"));
      // Long before the hour a process with background work is kept.
      const abandoned = yield* settle(
        started.missionId,
        (detail) =>
          detail.thread.state === "Resting" &&
          detail.handovers.some((line) => line.text === "Background work was abandoned."),
      );
      expect(abandoned.background).toEqual([]);
    }).pipe(Effect.provide(layer));
  });

  it.live("ends the process, its tasks and its wake when the owner stops the thread", () => {
    const { layer } = withClaude();
    return Effect.gen(function* () {
      const started = yield* startMission({ effort: "low", model: "haiku", text: "background 1500" });
      const waiting = yield* settle(
        started.missionId,
        (detail) =>
          detail.thread.state === "Waiting" &&
          detail.messages.filter((message) => message.sender === "agent").length >= 1,
      );
      const pid = pidOf(waiting.messages.find((message) => message.sender === "agent")?.text ?? "");
      yield* call({ _tag: "StopThread", threadId: started.threadId });
      const stopped = yield* read(started.missionId);
      expect(stopped.thread.state).toBe("Resting");
      expect(stopped.background).toEqual([]);
      expect(stopped.handovers.map((line) => line.text)).toContain("Background work was abandoned.");
      // Past the moment the command would have ended: nothing woke the thread for a new turn.
      yield* Effect.sleep("2500 millis");
      expect(isAlive(pid)).toBe(false);
      const later = yield* read(started.missionId);
      expect(later.messages.filter((message) => message.sender === "agent")).toHaveLength(1);
    }).pipe(Effect.provide(layer));
  });

  it.live("records an abandoned line and relaxes Waiting when the owner changes the thread's harness", () => {
    const { layer } = withClaude();
    return Effect.gen(function* () {
      const started = yield* startMission({ effort: "low", model: "haiku", text: "background 5000" });
      yield* settle(
        started.missionId,
        (detail) =>
          detail.thread.state === "Waiting" &&
          detail.messages.filter((message) => message.sender === "agent").length >= 1,
      );
      yield* call({
        _tag: "ChangeThreadRunner",
        accountId: null,
        effort: "low",
        harness: "codex",
        model: "default",
        threadId: started.threadId,
      });
      const after = yield* read(started.missionId);
      expect(after.thread.state).toBe("Resting");
      expect(after.background).toEqual([]);
      expect(after.handovers.map((line) => line.text)).toContain("Background work was abandoned.");
    }).pipe(Effect.provide(layer));
  });

  it.live("keeps background work and the harness process intact when a Stop transaction rolls back", () => {
    const { layer } = withClaude();
    return Effect.gen(function* () {
      const { BackgroundWork } = yield* Effect.promise(() => import("../../src/command/backgroundWork.ts"));
      const { Commands } = yield* Effect.promise(() => import("../../src/command/commands.ts"));
      const { stopThread } = yield* Effect.promise(() => import("../../src/work/lifecycle.ts"));
      const backgroundWork = yield* BackgroundWork;
      const commands = yield* Commands;
      const started = yield* startMission({ effort: "low", model: "haiku", text: "background 60000" });
      const waiting = yield* settle(
        started.missionId,
        (detail) =>
          detail.thread.state === "Waiting" &&
          detail.messages.filter((message) => message.sender === "agent").length >= 1,
      );
      const pid = pidOf(waiting.messages.find((message) => message.sender === "agent")?.text ?? "");

      const failed = yield* commands
        .run(stopThread(started.threadId).pipe(Effect.andThen(Effect.fail("simulated-db-failure"))))
        .pipe(Effect.flip);
      expect(failed).toBe("simulated-db-failure");
      expect(backgroundWork.has(started.threadId)).toBe(true);
      expect(isAlive(pid)).toBe(true);
      const stillWaiting = yield* read(started.missionId);
      expect(stillWaiting.thread.state).toBe("Waiting");
      expect(stillWaiting.handovers.map((line) => line.text)).not.toContain("Background work was abandoned.");
    }).pipe(Effect.provide(layer));
  });
});
