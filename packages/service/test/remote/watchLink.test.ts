import { describe, expect, it } from "@effect/vitest";
import { Effect } from "effect";
import { claimedMission, makeWorld } from "./fixtures/pairingWorld.ts";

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
        expect((yield* world.accessOf()).devices).toMatchObject([{ isConnected: true, isDirect: false }]);
        link.socket.close();
      }),
    ),
  );
});
