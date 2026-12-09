import { describe, expect, it } from "@effect/vitest";
import { defaultRealmId, type ServerFrame } from "@outlore/contracts";
import { Effect } from "effect";
import { SqlClient } from "effect/sql";
import { TestClock } from "effect/testing";
import { Changes, Sessions } from "../../src/core/index.ts";
import { call, withService } from "../fixtures/service.ts";
import { makeWorkRealm, seedMessage, seedQuest, seedQuestion } from "./realmFeedSeeds.ts";

// What a watch session is told of this host's Realms (realm-workspaces task 53): the cards with a needs-you count,
// recomputed at most every 5 s while someone watches, and sent only when it differs.

/** Lets the fibers that carry published values run. */
const flush = Effect.gen(function* () {
  for (let index = 0; index < 400; index++) yield* Effect.yieldNow;
});
/** Moves the test clock and lets what it wakes run. */
const advance = (millis: number) => TestClock.adjust(millis).pipe(Effect.andThen(flush));

/** Registers a watch session as a connection does, and keeps the frames it is sent. */
const watcher = Effect.gen(function* () {
  const sessions = yield* Sessions;
  const frames: ServerFrame[] = [];
  const send = (frame: ServerFrame) => void frames.push(frame);
  const remove = sessions.add(send, "laptop");
  sessions.watch(send);
  return {
    counts: () =>
      frames.flatMap((frame) => (frame._tag === "RealmWatch" ? [frame.realms.map((realm) => realm.needsOwner)] : [])),
    frames,
    remove,
  };
});

/** Opens a question on a new quest in the Realm and announces the change, as a committed command would. */
const askOwner = (id: string, realmId: string) =>
  Effect.gen(function* () {
    yield* seedQuest(id, realmId as never, { state: "Attention" });
    yield* seedQuestion(`q-${id}`, id, `t-${id}`, 1_000);
    yield* (yield* Changes).publish;
    yield* flush;
  });

describe("watching this host's Realms", () => {
  it.effect("answers every active Realm's card in display order with what needs the owner, unread left out", () =>
    withService(
      Effect.gen(function* () {
        const work = yield* makeWorkRealm;
        yield* seedQuest("m-asks", work.id, { state: "Attention" });
        yield* seedQuestion("q-1", "m-asks", "t-m-asks", 1_000);
        yield* seedQuest("m-unread", defaultRealmId);
        yield* seedMessage("msg-1", "m-unread", "t-m-unread", 2_000);
        const view = yield* call({ _tag: "WatchRealms" });
        expect(view.realms).toEqual([
          expect.objectContaining({ id: defaultRealmId, needsOwner: 0, position: 0 }),
          {
            crest: work.crest,
            id: work.id,
            look: "Dark",
            name: "Work",
            needsOwner: 1,
            position: work.position,
            theme: { _tag: "Classic", name: "Flexoki" },
          },
        ]);
      }),
    ),
  );

  it.effect("sends a watcher the new counts once, no sooner than 5 s after the last count", () =>
    withService(
      Effect.gen(function* () {
        const work = yield* makeWorkRealm;
        const screen = yield* watcher;
        yield* call({ _tag: "WatchRealms" });
        expect(screen.counts()).toEqual([[0, 0]]);
        yield* askOwner("m-1", work.id);
        yield* advance(4_000);
        expect(screen.counts()).toEqual([[0, 0]]);
        yield* advance(1_000);
        expect(screen.counts()).toEqual([
          [0, 0],
          [0, 1],
        ]);
        // Nothing changed since: no frame however long the watch lasts.
        yield* advance(60_000);
        expect(screen.counts()).toEqual([
          [0, 0],
          [0, 1],
        ]);
      }),
    ),
  );

  it.effect("sends nothing when a change leaves every count as it was", () =>
    withService(
      Effect.gen(function* () {
        yield* makeWorkRealm;
        const screen = yield* watcher;
        yield* call({ _tag: "WatchRealms" });
        yield* seedQuest("m-quiet", defaultRealmId);
        yield* (yield* Changes).publish;
        yield* advance(10_000);
        expect(screen.counts()).toEqual([[0, 0]]);
        expect(screen.frames.filter((frame) => frame._tag !== "RealmWatch")).toEqual([]);
      }),
    ),
  );

  it.effect("tells a watcher that joins within 5 s the last count, and catches up at the next tick", () =>
    withService(
      Effect.gen(function* () {
        const work = yield* makeWorkRealm;
        const first = yield* watcher;
        yield* call({ _tag: "WatchRealms" });
        yield* askOwner("m-1", work.id);
        const late = yield* call({ _tag: "WatchRealms" });
        expect(late.realms.map((realm) => realm.needsOwner)).toEqual([0, 0]);
        yield* advance(5_000);
        expect(first.counts()).toEqual([
          [0, 0],
          [0, 1],
        ]);
      }),
    ),
  );

  it.effect("counts afresh for a watcher that comes after everyone stopped watching", () =>
    withService(
      Effect.gen(function* () {
        const work = yield* makeWorkRealm;
        const first = yield* watcher;
        yield* call({ _tag: "WatchRealms" });
        first.remove();
        yield* askOwner("m-1", work.id);
        yield* advance(60_000);
        expect(first.counts()).toEqual([[0, 0]]);
        const second = yield* watcher;
        const view = yield* call({ _tag: "WatchRealms" });
        expect(view.realms.map((realm) => realm.needsOwner)).toEqual([0, 1]);
        expect(second.counts()).toEqual([[0, 1]]);
      }),
    ),
  );

  it.effect("retries recounting on the next sweep after a background recount fails", () =>
    withService(
      Effect.gen(function* () {
        const work = yield* makeWorkRealm;
        const screen = yield* watcher;
        yield* call({ _tag: "WatchRealms" });
        expect(screen.counts()).toEqual([[0, 0]]);
        yield* askOwner("m-fail", work.id);

        // Temporarily cause the realms query to fail during the first background recount.
        const sql = yield* SqlClient.SqlClient;
        yield* sql`ALTER TABLE realms RENAME TO realms_offline`;
        yield* advance(5_000);
        expect(screen.counts()).toEqual([[0, 0]]);

        // Once the database is readable again, the sweep retries after its 60 s backoff and pushes the new count.
        yield* sql`ALTER TABLE realms_offline RENAME TO realms`;
        yield* advance(60_000);
        expect(screen.counts()).toEqual([
          [0, 0],
          [0, 1],
        ]);
      }),
    ),
  );
});
