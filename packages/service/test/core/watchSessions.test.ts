import { describe, expect, it } from "@effect/vitest";
import type { ServerFrame } from "@outlore/contracts";
import { Effect, Layer, PubSub } from "effect";
import { TestClock } from "effect/testing";
import { Changes, changesLayer, Sessions, sessionsLayer } from "../../src/core/index.ts";

/** What the registry sends a watch session (realm-workspaces task 53): RealmWatch frames, and nothing a full screen gets. */

const layer = sessionsLayer.pipe(Layer.provideMerge(changesLayer));
const thread = "11111111-1111-4111-8111-111111111111";

/** Lets the fibers that carry published values run. */
const flush = Effect.gen(function* () {
  for (let index = 0; index < 400; index++) yield* Effect.yieldNow;
});

const screen = () => {
  const frames: ServerFrame[] = [];
  return { frames, send: (frame: ServerFrame) => void frames.push(frame) };
};

const realmWatch: ServerFrame = { _tag: "RealmWatch", realms: [] };

describe("the frames a watch session is sent", () => {
  it.effect("sends a watcher no Changed, Draft, terminal or phone frame", () =>
    Effect.gen(function* () {
      const sessions = yield* Sessions;
      const changes = yield* Changes;
      const watcher = screen();
      sessions.add(watcher.send, "laptop");
      sessions.watch(watcher.send);
      yield* changes.publish;
      yield* PubSub.publish(changes.drafts, { text: "Half a reply", threadId: thread });
      yield* flush;
      yield* TestClock.adjust(1_000);
      yield* flush;
      sessions.broadcast({ _tag: "TerminalData", data: "ls", id: "shell", sequence: 1 });
      const isSent = sessions.sendTo("laptop", {
        _tag: "PhoneCall",
        args: {},
        callId: "c",
        deviceId: "laptop",
        tool: "phone_info",
      });
      expect(watcher.frames).toEqual([]);
      expect(isSent).toBe(false);
    }).pipe(Effect.provide(layer)),
  );

  it.effect("registers a declared watch link as a watcher at once, with no reply so far and no device", () =>
    Effect.gen(function* () {
      const sessions = yield* Sessions;
      const changes = yield* Changes;
      yield* PubSub.publish(changes.drafts, { text: "Half a reply", threadId: thread });
      yield* flush;
      const watcher = screen();
      const remove = sessions.addWatcher(watcher.send);
      yield* changes.publish;
      yield* flush;
      sessions.broadcastWatch(realmWatch);
      expect(watcher.frames).toEqual([realmWatch]);
      expect(sessions.devices()).toEqual([]);
      expect(sessions.watcherCount()).toBe(1);
      remove();
      expect(sessions.watcherCount()).toBe(0);
    }).pipe(Effect.provide(layer)),
  );

  it.effect("gives a watcher that joined mid-reply nothing of the reply after it watches", () =>
    Effect.gen(function* () {
      const sessions = yield* Sessions;
      const changes = yield* Changes;
      const watcher = screen();
      sessions.add(watcher.send, "laptop");
      sessions.watch(watcher.send);
      yield* PubSub.publish(changes.drafts, { text: "Half", threadId: thread });
      yield* flush;
      yield* PubSub.publish(changes.drafts, { text: "Half a reply", threadId: thread });
      yield* TestClock.adjust(200);
      yield* flush;
      yield* PubSub.publish(changes.drafts, { text: "", threadId: thread });
      yield* flush;
      expect(watcher.frames).toEqual([]);
    }).pipe(Effect.provide(layer)),
  );

  it.effect("sends RealmWatch frames to watchers only", () =>
    Effect.gen(function* () {
      const sessions = yield* Sessions;
      const watcher = screen();
      const full = screen();
      sessions.add(watcher.send, "laptop");
      sessions.add(full.send);
      sessions.watch(watcher.send);
      sessions.broadcastWatch({ _tag: "RealmWatch", realms: [] });
      sessions.broadcast({ _tag: "Changed", sequence: 3 });
      expect(watcher.frames).toEqual([realmWatch]);
      expect(full.frames).toEqual([{ _tag: "Changed", sequence: 3 }]);
    }).pipe(Effect.provide(layer)),
  );

  it.effect("counts the watchers, and leaves a watching device out of the connected devices", () =>
    Effect.gen(function* () {
      const sessions = yield* Sessions;
      const left: string[] = [];
      sessions.onLeave((deviceId) => left.push(deviceId));
      const watcher = screen();
      const removeWatcher = sessions.add(watcher.send, "laptop");
      sessions.add(screen().send, "phone");
      expect(sessions.watcherCount()).toBe(0);
      sessions.watch(watcher.send);
      expect(sessions.watcherCount()).toBe(1);
      // Phone frames go only to devices in this list: a watching device is no longer one to call.
      expect(sessions.devices()).toEqual(["phone"]);
      expect(left).toEqual(["laptop"]);
      removeWatcher();
      expect(sessions.watcherCount()).toBe(0);
      expect(left).toEqual(["laptop"]);
    }).pipe(Effect.provide(layer)),
  );

  it.effect("ignores a screen that was never registered or has gone", () =>
    Effect.gen(function* () {
      const sessions = yield* Sessions;
      const gone = screen();
      sessions.add(gone.send)();
      sessions.watch(gone.send);
      sessions.watch(screen().send);
      sessions.broadcastWatch({ _tag: "RealmWatch", realms: [] });
      expect(sessions.watcherCount()).toBe(0);
      expect(gone.frames).toEqual([]);
    }).pipe(Effect.provide(layer)),
  );
});
