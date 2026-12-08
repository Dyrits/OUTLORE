import { describe, expect, it } from "@effect/vitest";
import { Effect } from "effect";
import { SqlClient } from "effect/sql";
import { Sessions } from "../../src/core/index.ts";
import { claimedMission, makeWorld, until } from "./fixtures/pairingWorld.ts";

// A paired device that watches its host through a real local relay (realm-workspaces task 53): it is answered with the
// host's Realm cards, may ask nothing else, and is sent none of the frames a full link gets.

describe("watching a paired host through the relay", () => {
  it.live("answers WatchRealms, refuses everything after, and sends no Changed frame", () =>
    Effect.scoped(
      Effect.gen(function* () {
        const world = yield* makeWorld();
        yield* world.allowPairing;
        const host = yield* world.pair(yield* world.newCode());
        const link = yield* world.bridge(host.id);
        expect(yield* world.ask(link, "1", { _tag: "WatchRealms" })).toMatchObject({
          _tag: "Success",
          value: { realms: [{ id: "iskios", needsOwner: 0, position: 0 }] },
        });
        expect(yield* world.ask(link, "2", { _tag: "ListRealms" })).toEqual({
          _tag: "Failure",
          error: { kind: "AccessRefused", message: "A watching link can only watch." },
          id: "2",
        });
        expect(yield* world.ask(link, "3", claimedMission("Not from a watcher"))).toMatchObject({
          _tag: "Failure",
          error: { kind: "AccessRefused" },
        });
        // The host's own window commits a change; a full link would be told within a quarter of a second.
        yield* world.host({
          _tag: "StartMission",
          effort: "default",
          model: "default",
          requestId: crypto.randomUUID(),
          text: "Started at the host",
          workspacePath: null,
        });
        yield* Effect.sleep("600 millis");
        expect(link.frames.map((frame) => frame._tag).filter((tag) => tag !== "RealmWatch")).toEqual([
          "Success",
          "Failure",
          "Failure",
        ]);
        expect(
          yield* world.host({ _tag: "ListMissions", isArchived: false, search: null, state: null, workspaceId: null }),
        ).toMatchObject({
          missions: [{ title: expect.any(String) }],
        });
        link.socket.close();
      }),
    ),
  );

  it.live("opens the desktop's watch link on its own loopback path and watches through it", () =>
    Effect.scoped(
      Effect.gen(function* () {
        const world = yield* makeWorld();
        yield* world.allowPairing;
        const host = yield* world.pair(yield* world.newCode());
        const link = yield* world.watch(host.id);
        expect(yield* world.ask(link, "1", { _tag: "WatchRealms" })).toMatchObject({
          _tag: "Success",
          value: { realms: [{ id: "iskios", needsOwner: 0 }] },
        });
        expect(yield* world.ask(link, "2", { _tag: "ReadHostName" })).toMatchObject({
          _tag: "Failure",
          error: { kind: "AccessRefused" },
        });
        // A device that only watches is not a connected one.
        expect((yield* world.accessOf()).devices).toMatchObject([{ isConnected: false, isDirect: false }]);
        link.socket.close();
      }),
    ),
  );

  it.live("sends a watch link through the relay nothing of a reply being written, nor any Changed frame", () =>
    Effect.scoped(
      Effect.gen(function* () {
        const world = yield* makeWorld();
        yield* world.allowPairing;
        const host = yield* world.pair(yield* world.newCode());
        yield* world.writeReply("host", "Half a reply nobody watching may read");
        const link = yield* world.watch(host.id);
        const sessions = yield* Sessions.pipe(Effect.provideContext(world.hostContext));
        yield* until(() => sessions.watcherCount() === 1 || undefined);
        // The connection is announced to the host's screens; a full link would be told within a quarter of a second.
        yield* Effect.sleep("600 millis");
        yield* world.ask(link, "1", { _tag: "WatchRealms" });
        expect(link.frames.map((frame) => frame._tag).filter((tag) => tag !== "RealmWatch")).toEqual(["Success"]);
        link.socket.close();
      }),
    ),
  );
});

/** A paired device holding both kinds of link at once, as two web windows sharing one pairing do. */
const pairedWorld = Effect.gen(function* () {
  const world = yield* makeWorld();
  yield* world.allowPairing;
  const host = yield* world.pair(yield* world.newCode());
  return { host, world };
});

const watchRealms = { _tag: "WatchRealms" };
const listRealms = { _tag: "ListRealms" };

describe("holding a watch link beside the same device's other links", () => {
  it.live("leaves the full connection open when a watch link opens", () =>
    Effect.scoped(
      Effect.gen(function* () {
        const { host, world } = yield* pairedWorld;
        const full = yield* world.bridge(host.id);
        yield* world.ask(full, "1", listRealms);
        const watch = yield* world.watch(host.id);
        yield* world.ask(watch, "1", watchRealms);
        yield* Effect.sleep("300 millis");
        expect(full.closed).toBeNull();
        expect(yield* world.ask(full, "2", listRealms)).toMatchObject({ _tag: "Success" });
        full.socket.close();
        watch.socket.close();
      }),
    ),
  );

  it.live("leaves a watch link open when a full connection opens", () =>
    Effect.scoped(
      Effect.gen(function* () {
        const { host, world } = yield* pairedWorld;
        const watch = yield* world.watch(host.id);
        yield* world.ask(watch, "1", watchRealms);
        const full = yield* world.bridge(host.id);
        yield* world.ask(full, "1", listRealms);
        yield* Effect.sleep("300 millis");
        expect(watch.closed).toBeNull();
        full.socket.close();
        watch.socket.close();
      }),
    ),
  );

  it.live("keeps the watch links of two windows open together", () =>
    Effect.scoped(
      Effect.gen(function* () {
        const { host, world } = yield* pairedWorld;
        const first = yield* world.watch(host.id);
        yield* world.ask(first, "1", watchRealms);
        const second = yield* world.watch(host.id);
        yield* world.ask(second, "1", watchRealms);
        yield* Effect.sleep("300 millis");
        expect(first.closed).toBeNull();
        expect(second.closed).toBeNull();
        first.socket.close();
        second.socket.close();
      }),
    ),
  );

  it.live("closes the full connection and every watch link when the device is disconnected", () =>
    Effect.scoped(
      Effect.gen(function* () {
        const { host, world } = yield* pairedWorld;
        const full = yield* world.bridge(host.id);
        yield* world.ask(full, "1", listRealms);
        const first = yield* world.watch(host.id);
        yield* world.ask(first, "1", watchRealms);
        const second = yield* world.watch(host.id);
        yield* world.ask(second, "1", watchRealms);
        const access = (yield* world.accessOf()) as { devices: ReadonlyArray<{ id: string }> };
        yield* world.host({ _tag: "DisconnectDevice", deviceId: access.devices[0]?.id as never });
        yield* until(() => (full.closed && first.closed && second.closed) || undefined);
      }),
    ),
  );

  it.live("closes every link when paired devices are no longer allowed", () =>
    Effect.scoped(
      Effect.gen(function* () {
        const { host, world } = yield* pairedWorld;
        const full = yield* world.bridge(host.id);
        yield* world.ask(full, "1", listRealms);
        const watch = yield* world.watch(host.id);
        yield* world.ask(watch, "1", watchRealms);
        yield* world.host({ _tag: "SetRemoteAccess", isEnabled: false });
        yield* until(() => (full.closed && watch.closed) || undefined);
      }),
    ),
  );

  it.live("tells every admitted link to close when access changes", () =>
    Effect.scoped(
      Effect.gen(function* () {
        const { world } = yield* pairedWorld;
        const presence = yield* world.presence;
        const access = (yield* world.accessOf()) as { devices: ReadonlyArray<{ id: string }> };
        const closed: string[] = [];
        for (const [name, isWatching] of [
          ["full", false],
          ["watch", true],
        ] as const) {
          yield* world.hostSql((sql) =>
            presence
              .admitDevice(access.devices[0]?.id ?? "", () => closed.push(name), isWatching)
              .pipe(Effect.provideService(SqlClient.SqlClient, sql)),
          );
        }
        expect(closed).toEqual([]);
        presence.closeAll();
        expect(closed).toEqual(["full", "watch"]);
      }),
    ),
  );
});

describe("watching this computer's own service", () => {
  it.live("sends the window's watch link nothing of a reply being written before or after it asks", () =>
    Effect.scoped(
      Effect.gen(function* () {
        const world = yield* makeWorld();
        yield* world.writeReply("controller", "Half a reply");
        const link = yield* world.watchOwn();
        yield* Effect.sleep("300 millis");
        yield* world.writeReply("controller", "Half a reply, and more");
        yield* Effect.sleep("300 millis");
        expect(yield* world.ask(link, "1", { _tag: "WatchRealms" })).toMatchObject({ _tag: "Success" });
        expect(yield* world.ask(link, "2", { _tag: "ListRealms" })).toMatchObject({
          _tag: "Failure",
          error: { kind: "AccessRefused" },
        });
        expect(link.frames.map((frame) => frame._tag).filter((tag) => tag !== "RealmWatch")).toEqual([
          "Success",
          "Failure",
        ]);
        link.socket.close();
      }),
    ),
  );
});
