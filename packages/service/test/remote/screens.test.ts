import { describe, expect, it } from "@effect/vitest";
import {
  defaultRealmCrest,
  defaultRealmId,
  defaultRealmLook,
  defaultRealmTheme,
  type RealmWatchCard,
  type RequestSource,
  type ServerFrame,
} from "@outlore/contracts";
import { Deferred, Effect, Fiber, Layer } from "effect";
import { changesLayer, Sessions, sessionsLayer } from "../../src/core/index.ts";
import { openScreen } from "../../src/remote/index.ts";

/**
 * A connected screen's gate (realm-workspaces task 53): once it asks WatchRealms it may ask nothing else and is sent
 * nothing but RealmWatch frames and the answers to what it asked after, whichever way it connected.
 */

const layer = sessionsLayer.pipe(Layer.provideMerge(changesLayer));

const frameOf = (id: string, tag: string) => JSON.stringify({ id, request: { _tag: tag } });

/** A Realm card as a WatchRealms answer or a RealmWatch frame carries it. */
const card = (needsOwner: number): RealmWatchCard => ({
  crest: defaultRealmCrest,
  id: defaultRealmId,
  look: defaultRealmLook,
  name: "Iskios",
  needsOwner,
  position: 0,
  theme: defaultRealmTheme,
});

/**
 * A screen over a fake service that answers every request with its tag, and the frames it was sent. `counted` stands
 * for a WatchRealms that counts afresh, telling every watcher the views it lists before it answers with the last.
 */
const screenOver = (
  source: RequestSource,
  gate: Deferred.Deferred<void> | null = null,
  counted: ReadonlyArray<ReadonlyArray<RealmWatchCard>> = [],
  isWatching = false,
) =>
  Effect.gen(function* () {
    const sessions = yield* Sessions;
    const frames: ServerFrame[] = [];
    const asked: string[] = [];
    const handle = (request: { readonly _tag: string }) =>
      Effect.gen(function* () {
        asked.push(request._tag);
        // A request asked before the switch may still be answering when the screen starts watching.
        if (request._tag === "ListRealms" && gate !== null) yield* Deferred.await(gate);
        for (const realms of counted) sessions.broadcastWatch({ _tag: "RealmWatch", realms });
        return request._tag === "WatchRealms" ? { realms: counted.at(-1) ?? [] } : [];
      });
    const screen = openScreen({
      handle: handle as never,
      isWatching,
      send: (frame) => void frames.push(frame),
      sessions,
      source,
    });
    return { asked, frames, screen, sessions };
  });

const sources: ReadonlyArray<readonly [string, RequestSource]> = [
  ["the owner's loopback window", { isPairedDevice: false }],
  ["a paired device, through the relay or a direct channel", { deviceId: "laptop", isPairedDevice: true }],
];

describe.each(sources)("a watch session of %s", (_name, source) => {
  it.effect("answers WatchRealms and then refuses every other request without asking the service", () =>
    Effect.gen(function* () {
      const { asked, frames, screen } = yield* screenOver(source);
      yield* screen.answer(frameOf("1", "WatchRealms"));
      yield* screen.answer(frameOf("2", "ListRealms"));
      yield* screen.answer(frameOf("3", "ReadSettings"));
      yield* screen.answer(frameOf("4", "WatchRealms"));
      expect(asked).toEqual(["WatchRealms", "WatchRealms"]);
      expect(frames).toEqual([
        { _tag: "Success", id: "1", value: { realms: [] } },
        { _tag: "Failure", error: { kind: "AccessRefused", message: "A watching link can only watch." }, id: "2" },
        { _tag: "Failure", error: { kind: "AccessRefused", message: "A watching link can only watch." }, id: "3" },
        { _tag: "Success", id: "4", value: { realms: [] } },
      ]);
    }).pipe(Effect.provide(layer)),
  );

  it.effect("receives no Changed or other broadcast frame once it watches, only RealmWatch frames", () =>
    Effect.gen(function* () {
      const { frames, screen, sessions } = yield* screenOver(source);
      yield* screen.answer(frameOf("1", "WatchRealms"));
      frames.length = 0;
      sessions.broadcast({ _tag: "Changed", sequence: 1 });
      sessions.broadcast({ _tag: "Draft", text: "secret", threadId: "t" as never });
      sessions.broadcast({ _tag: "TerminalExit", id: "shell" });
      sessions.sendTo("laptop", { _tag: "PhoneCall", args: {}, callId: "c", deviceId: "laptop", tool: "phone_info" });
      sessions.broadcastWatch({ _tag: "RealmWatch", realms: [card(1)] });
      expect(frames).toEqual([{ _tag: "RealmWatch", realms: [card(1)] }]);
    }).pipe(Effect.provide(layer)),
  );

  it.effect("drops the answer to a request it asked before it started watching", () =>
    Effect.gen(function* () {
      const gate = yield* Deferred.make<void>();
      const { frames, screen } = yield* screenOver(source, gate);
      const earlier = yield* Effect.forkChild(screen.answer(frameOf("1", "ListRealms")));
      yield* Effect.yieldNow;
      yield* screen.answer(frameOf("2", "WatchRealms"));
      yield* Deferred.succeed(gate, void 0);
      yield* Fiber.join(earlier);
      expect(frames).toEqual([{ _tag: "Success", id: "2", value: { realms: [] } }]);
    }).pipe(Effect.provide(layer)),
  );

  it.effect("is sent a view its answer carries once, and a different view counted meanwhile after the answer", () =>
    Effect.gen(function* () {
      const { frames, screen, sessions } = yield* screenOver(source, null, [[card(2)], [card(1)]]);
      yield* screen.answer(frameOf("1", "WatchRealms"));
      sessions.broadcastWatch({ _tag: "RealmWatch", realms: [card(1)] });
      sessions.broadcastWatch({ _tag: "RealmWatch", realms: [card(3)] });
      expect(frames).toEqual([
        { _tag: "Success", id: "1", value: { realms: [card(1)] } },
        { _tag: "RealmWatch", realms: [card(3)] },
      ]);
    }).pipe(Effect.provide(layer)),
  );

  it.effect("drops what a malformed frame would be answered with", () =>
    Effect.gen(function* () {
      const { frames, screen } = yield* screenOver(source);
      yield* screen.answer(frameOf("1", "WatchRealms"));
      frames.length = 0;
      yield* screen.answer(JSON.stringify({ id: "2", request: { _tag: "NoSuchRequest" } }));
      expect(frames).toEqual([]);
    }).pipe(Effect.provide(layer)),
  );

  it.effect("stops sending anything once it is removed", () =>
    Effect.gen(function* () {
      const { frames, screen, sessions } = yield* screenOver(source);
      yield* screen.answer(frameOf("1", "WatchRealms"));
      screen.remove();
      frames.length = 0;
      sessions.broadcastWatch({ _tag: "RealmWatch", realms: [card(1)] });
      expect(frames).toEqual([]);
      expect(sessions.watcherCount()).toBe(0);
    }).pipe(Effect.provide(layer)),
  );
});

describe("a link declared as a watch link when it opened", () => {
  it.effect("is never among the devices connected, and is sent nothing before it asks", () =>
    Effect.gen(function* () {
      const source = { deviceId: "laptop", isPairedDevice: true };
      const { frames, sessions } = yield* screenOver(source, null, [], true);
      sessions.broadcast({ _tag: "Changed", sequence: 1 });
      expect(frames).toEqual([]);
      expect(sessions.devices()).toEqual([]);
      expect(sessions.watcherCount()).toBe(1);
    }).pipe(Effect.provide(layer)),
  );
});

describe("a full screen", () => {
  it.effect("is answered and sent broadcast frames as before", () =>
    Effect.gen(function* () {
      const { frames, screen, sessions } = yield* screenOver({ deviceId: "phone", isPairedDevice: true });
      yield* screen.answer(frameOf("1", "ListRealms"));
      sessions.broadcast({ _tag: "Changed", sequence: 1 });
      sessions.broadcastWatch({ _tag: "RealmWatch", realms: [] });
      expect(frames).toEqual([
        { _tag: "Success", id: "1", value: [] },
        { _tag: "Changed", sequence: 1 },
      ]);
      expect(sessions.devices()).toEqual(["phone"]);
    }).pipe(Effect.provide(layer)),
  );
});
