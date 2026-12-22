import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "@effect/vitest";
import { defaultRealmId, type MissionDetail } from "@outlore/contracts";
import { Effect } from "effect";
import { afterEach } from "vitest";
import { Commands } from "../../src/command/commands.ts";
import { fakeHarnessLayer, serviceLayer } from "../../src/index.ts";
import { admitBackgroundWake } from "../../src/work/turnAdmission.ts";
import { recordTurnFailure } from "../../src/work/turns.ts";
import { listed } from "../fixtures/guildmaster.ts";
import { call, codexBackup, open, read, sendTo, settle, startMission, tool } from "../fixtures/service.ts";

// CHG-1038: a turn that fails for good is told to the thread above, an errand's quest or a quest's channel.

const directories: string[] = [];
afterEach(() => {
  for (const directory of directories.splice(0)) rmSync(directory, { force: true, recursive: true });
});

const live = () => {
  const directory = mkdtempSync(join(tmpdir(), "outlore-failure-reports-"));
  directories.push(directory);
  return serviceLayer({
    filename: join(directory, "outlore.sqlite"),
    harness: fakeHarnessLayer("10 millis"),
    homeFolder: directory,
    scratchRoot: join(directory, "missions"),
  });
};

const borderlandsChannel = call({ _tag: "ReadGuildmaster", channelId: null, realmId: defaultRealmId });

const threadMessages = (detail: MissionDetail) => detail.messages.filter((message) => message.sender === "thread");
const agentMessages = (detail: MissionDetail) => detail.messages.filter((message) => message.sender === "agent");

const hasFailed = (threadId: string) => (detail: MissionDetail) =>
  detail.threads.some((thread) => thread.id === threadId && thread.state === "Failed");

describe("telling the thread above of a failure", () => {
  it.live("tells an errand's quest it failed, without the failure's text, and the quest takes a turn on it", () =>
    Effect.gen(function* () {
      const started = yield* startMission({ text: "Plan the work" });
      yield* settle(started.missionId, (detail) => detail.thread.state === "Resting");
      const errand = yield* open(started.threadId, "fail claude boom");
      yield* settle(started.missionId, hasFailed(errand.threadId));
      const quest = yield* settle(
        started.missionId,
        (detail) => detail.thread.state === "Resting" && agentMessages(detail).length === 2,
      );
      const [report, ...others] = threadMessages(quest);
      expect(others).toEqual([]);
      expect(report?.text).toContain(`(id ${errand.threadId}) failed and sends no result.`);
      expect(report?.text).not.toContain("boom");
    }).pipe(Effect.provide(live())),
  );

  it.live("tells of a failed background wake even with a backup, since no message waits to run again", () =>
    Effect.gen(function* () {
      const started = yield* startMission({ text: "Plan the work" });
      yield* settle(started.missionId, (detail) => detail.thread.state === "Resting");
      const errand = yield* open(started.threadId, "Hello");
      yield* settle(started.missionId, (detail) => agentMessages(detail).length === 1);
      yield* settle(started.missionId, (detail) =>
        detail.threads.some((thread) => thread.id === errand.threadId && thread.state === "Resting"),
      );
      yield* call({ _tag: "SetThreadBackups", backups: [codexBackup], threadId: errand.threadId });
      const turn = yield* admitBackgroundWake(errand.threadId);
      if (turn === null || turn === "taken") throw new Error("Expected an admitted background wake turn.");
      yield* (yield* Commands).run(recordTurnFailure(errand.threadId, turn, "boom"));
      yield* settle(started.missionId, (detail) =>
        threadMessages(detail).some((message) => message.text.includes("failed and sends no result")),
      );
    }).pipe(Effect.provide(live())),
  );

  it.live("says nothing of an errand whose failed turn had already sent its result", () =>
    Effect.gen(function* () {
      const started = yield* startMission({ text: "Plan the work" });
      yield* settle(started.missionId, (detail) => detail.thread.state === "Resting");
      const report = `call report_result ${JSON.stringify({ journal: "nothing to record", result: "All done" })}`;
      const errand = yield* open(started.threadId, `${report}\nfail claude boom`);
      yield* settle(started.missionId, hasFailed(errand.threadId));
      yield* Effect.sleep("200 millis");
      const texts = threadMessages(yield* read(started.missionId)).map((message) => message.text);
      expect(texts).toEqual(["All done"]);
    }).pipe(Effect.provide(live())),
  );

  it.live("tells the channel once that a quest owing it an answer failed", () =>
    Effect.gen(function* () {
      const started = yield* startMission({ text: "fail claude boom" });
      yield* settle(started.missionId, (detail) => detail.thread.state === "Failed");
      const channel = yield* borderlandsChannel;
      const detail = yield* settle(channel.missionId, (current) => agentMessages(current).length > 0);
      yield* Effect.sleep("200 millis");
      const [report, ...others] = threadMessages(detail);
      expect(others).toEqual([]);
      expect(report?.text).toContain(`(id ${started.missionId}) failed.`);
      expect(report?.text).not.toContain("boom");
      expect(report?.fromMissionId).toBe(started.missionId);
      expect(agentMessages(yield* read(channel.missionId))).toHaveLength(1);
    }).pipe(Effect.provide(live())),
  );

  it.live("says nothing to the channel when the quest's answers are switched off", () =>
    Effect.gen(function* () {
      const started = yield* startMission({ text: "Hello" });
      yield* settle(started.missionId, (detail) => detail.thread.state === "Resting");
      yield* call({ _tag: "SetQuestAnswers", isOn: false, missionId: started.missionId });
      const channel = yield* borderlandsChannel;
      const before = threadMessages(yield* read(channel.missionId)).length;
      yield* sendTo(started.threadId, "fail claude boom");
      yield* settle(started.missionId, (detail) => detail.thread.state === "Failed");
      yield* Effect.sleep("200 millis");
      expect(threadMessages(yield* read(channel.missionId))).toHaveLength(before);
    }).pipe(Effect.provide(live())),
  );

  it.live("says nothing of a failure a backup Companion takes over", () =>
    Effect.gen(function* () {
      const started = yield* startMission({ text: "Hello" });
      yield* settle(started.missionId, (detail) => detail.thread.state === "Resting");
      yield* call({ _tag: "SetThreadBackups", backups: [codexBackup], threadId: started.threadId });
      const channel = yield* borderlandsChannel;
      yield* sendTo(started.threadId, "fail claude boom");
      yield* settle(
        started.missionId,
        (detail) => detail.thread.state === "Resting" && agentMessages(detail).length === 2,
      );
      yield* Effect.sleep("200 millis");
      const texts = threadMessages(yield* read(channel.missionId)).map((message) => message.text);
      expect(texts.filter((text) => text.includes("failed"))).toEqual([]);
    }).pipe(Effect.provide(live())),
  );
});

describe("what a channel may do when the owner wrote nothing", () => {
  it.live("asks before opening a quest in a turn another thread's words started", () =>
    Effect.gen(function* () {
      const channel = yield* borderlandsChannel;
      const started = yield* startMission({ text: "Hello" });
      yield* settle(channel.missionId, (detail) => agentMessages(detail).length === 1);
      // The owner's last message here has no quest under it, so nothing but the rule stops one opening there.
      yield* sendTo(channel.threadId, "Thanks");
      yield* settle(
        channel.missionId,
        (detail) => detail.thread.state === "Resting" && agentMessages(detail).length === 2,
      );
      const planted = `call suggest_mission ${JSON.stringify({ text: "Do the next thing", title: "Next" })}`;
      yield* tool(started.threadId, "send_thread_message", { text: planted, to: channel.threadId });
      yield* settle(channel.missionId, (detail) => detail.thread.state === "Attention");
      const quests = yield* listed;
      expect(quests.missions.map((quest) => quest.title)).not.toContain("Next");
    }).pipe(Effect.provide(live())),
  );
});
