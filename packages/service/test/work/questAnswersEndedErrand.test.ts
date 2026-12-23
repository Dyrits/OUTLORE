import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "@effect/vitest";
import { defaultRealmId, type MissionDetail, type ThreadId } from "@outlore/contracts";
import { Effect } from "effect";
import { afterEach } from "vitest";
import { fakeHarnessLayer, serviceLayer } from "../../src/index.ts";
import { call, open, read, settle } from "../fixtures/service.ts";

// An errand that ends with no result, however it ends, must not leave the channel without its quest's answer (CHG-1059).

const directories: string[] = [];
afterEach(() => {
  for (const directory of directories.splice(0)) rmSync(directory, { force: true, recursive: true });
});

const live = () => {
  const directory = mkdtempSync(join(tmpdir(), "outlore-ended-errand-"));
  directories.push(directory);
  return serviceLayer({
    filename: join(directory, "outlore.sqlite"),
    harness: fakeHarnessLayer("10 millis"),
    homeFolder: directory,
    scratchRoot: join(directory, "missions"),
  });
};

const channelAnswers = Effect.fnUntraced(function* () {
  const channel = yield* call({ _tag: "ReadGuildmaster", channelId: null, realmId: defaultRealmId });
  const detail = yield* read(channel.missionId);
  return detail.messages.filter((message) => message.questAnswer != null).map((message) => message.text);
});

const hasReplied = (detail: MissionDetail) =>
  detail.thread.state !== "Underway" && detail.messages.some((message) => message.sender === "agent");

/** A quest whose reply came while its errand was still at work, so the channel is still owed it. */
const startWithErrand = Effect.fnUntraced(function* (errandText: string) {
  const started = yield* call({
    _tag: "StartMission",
    effort: "default",
    model: "default",
    realmId: defaultRealmId,
    requestId: "ended-errand",
    text: "wait 600",
    workspacePath: null,
  });
  yield* settle(started.missionId, (detail) => detail.thread.state === "Underway");
  const errand = yield* open(started.threadId, errandText);
  yield* settle(started.missionId, hasReplied);
  expect(yield* channelAnswers()).toEqual([]);
  return { errandId: errand.threadId, missionId: started.missionId };
});

const owedAnswer = Effect.fnUntraced(function* () {
  for (let attempt = 0; attempt < 100 && (yield* channelAnswers()).length === 0; attempt++)
    yield* Effect.sleep("50 millis");
  return yield* channelAnswers();
});

describe("posting a quest's answer when an errand ends with no result", () => {
  const owner = {
    archived: (threadId: ThreadId) => call({ _tag: "ArchiveThread", threadId }),
    deleted: (threadId: ThreadId) =>
      Effect.gen(function* () {
        const preview = yield* call({ _tag: "PreviewDeletion", threadId });
        yield* call({ _tag: "DeleteThread", confirmation: preview.confirmation, threadId });
      }),
    "marked done": (threadId: ThreadId) => call({ _tag: "MarkThreadDone", threadId }),
    stopped: (threadId: ThreadId) => call({ _tag: "StopThread", threadId }),
  };

  for (const [ending, end] of Object.entries(owner))
    it.live(`posts it when the errand is ${ending}`, () =>
      Effect.gen(function* () {
        const { errandId } = yield* startWithErrand("wait 5000");
        yield* end(errandId);
        expect(yield* owedAnswer()).toEqual(["Echo: waited 600"]);
      }).pipe(Effect.provide(live())),
    );

  it.live("posts it when the errand's turn ends without reporting", () =>
    Effect.gen(function* () {
      yield* startWithErrand("wait 900");
      expect(yield* owedAnswer()).toEqual(["Echo: waited 600"]);
    }).pipe(Effect.provide(live())),
  );

  it.live("waits while another errand is still at work", () =>
    Effect.gen(function* () {
      const { errandId, missionId } = yield* startWithErrand("wait 5000");
      const quest = yield* read(missionId);
      yield* open(quest.thread.id, "wait 5000");
      yield* call({ _tag: "StopThread", threadId: errandId });
      yield* Effect.sleep("200 millis");
      expect(yield* channelAnswers()).toEqual([]);
    }).pipe(Effect.provide(live())),
  );
});
