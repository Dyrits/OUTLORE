import type { RealmWatchView } from "@outlore/contracts";
import { Clock, Context, Effect, Layer, PubSub, Queue } from "effect";
import type { SqlError } from "effect/sql";
import { SqlClient } from "effect/sql";
import { Changes, Sessions } from "../core/index.ts";
import { readNeedsOwnerCount } from "./attentionItems.ts";
import { listRealms } from "./realms.ts";
import { timedSweep } from "./timedSweep.ts";

/** The shortest time between two counts of what needs the owner, whatever changes and however many watch. */
export const watchRecountMillis = 5_000;

/**
 * What this host tells the devices that watch it (realm-workspaces, Batch 5, ADR 0034): its active Realms' cards, each
 * with how many items need the owner there.
 */
export class RealmWatchCounts extends Context.Service<
  RealmWatchCounts,
  {
    /** The view a watch session is answered with: the last count when it is under 5 s old, else a new one. */
    readonly read: Effect.Effect<RealmWatchView, SqlError.SqlError>;
  }
>()("outlore/RealmWatchCounts") {}

/** Counts every active Realm's needs-you items, in display order; unread messages are not counted (CHG-0954). */
const countRealms = Effect.gen(function* () {
  const realms = yield* listRealms;
  const cards = yield* Effect.forEach(realms, (realm) =>
    Effect.map(readNeedsOwnerCount(realm.id), (needsOwner) => ({
      crest: realm.crest,
      id: realm.id,
      look: realm.look,
      name: realm.name,
      needsOwner,
      position: realm.position,
      theme: realm.theme,
    })),
  );
  return { realms: cards } satisfies RealmWatchView;
});

/**
 * Counts again at most every 5 s and only while someone watches: a committed change marks the count stale, and the
 * sweep counts once 5 s have passed since the last count. A RealmWatch frame goes to the watchers only when the view
 * differs from the one last sent, so a quiet host sends nothing.
 */
export const realmWatchLayer = Layer.effect(
  RealmWatchCounts,
  Effect.gen(function* () {
    const sessions = yield* Sessions;
    const changes = yield* Changes;
    const sql = yield* SqlClient.SqlClient;
    // Wakes the sweep from its idle wait; one waiting wake is enough, so later ones are dropped.
    const wakes = yield* Queue.dropping<void>(1);
    let latest: RealmWatchView | null = null;
    let latestText: string | null = null;
    let countedAt = 0;
    let isStale = true;

    /** Counts now, and sends the watchers the view when it differs from the last one. */
    const recount = Effect.gen(function* () {
      isStale = false;
      const startedAt = yield* Clock.currentTimeMillis;
      const view = yield* countRealms;
      countedAt = startedAt;
      const text = JSON.stringify(view);
      latest = view;
      if (text === latestText) return view;
      latestText = text;
      sessions.broadcastWatch({ _tag: "RealmWatch", realms: view.realms });
      return view;
    }).pipe(
      Effect.onError(() =>
        Effect.sync(() => {
          isStale = true;
        }),
      ),
      Effect.provideService(SqlClient.SqlClient, sql),
    );

    yield* PubSub.subscribe(changes.pubsub).pipe(
      Effect.flatMap((subscription) =>
        PubSub.take(subscription).pipe(
          Effect.flatMap(() => {
            isStale = true;
            // Nobody watching: the count waits for the next watcher, who is counted for afresh.
            return sessions.watcherCount() > 0 ? Queue.offer(wakes, void 0) : Effect.void;
          }),
          Effect.forever,
          Effect.forkScoped,
        ),
      ),
    );

    yield* timedSweep({
      isRunAtStart: false,
      isWakeOnlyWhenIdle: true,
      name: "The Realm watch count",
      untilNext: Effect.gen(function* () {
        if (sessions.watcherCount() === 0 || !isStale) return null;
        return Math.max(0, countedAt + watchRecountMillis - (yield* Clock.currentTimeMillis));
      }),
      wakeOn: Queue.take(wakes),
      work: Effect.gen(function* () {
        if (sessions.watcherCount() === 0 || !isStale) return;
        if ((yield* Clock.currentTimeMillis) - countedAt < watchRecountMillis) return;
        yield* recount;
      }),
    });

    return {
      read: Effect.gen(function* () {
        const now = yield* Clock.currentTimeMillis;
        // The sweep looks again, so a count left stale here is sent once its 5 s are up.
        yield* Queue.offer(wakes, void 0);
        if (latest !== null && now - countedAt < watchRecountMillis) return latest;
        return yield* recount;
      }),
    };
  }),
);
