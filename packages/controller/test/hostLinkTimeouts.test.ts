import { describe, expect, it } from "@effect/vitest";
import { openResponder, roomPrologue, type SecureChannel } from "@outlore/channel";
import type { startNodeRelay } from "@outlore/relay";
import { Effect, Fiber } from "effect";
import { TestClock } from "effect/testing";
import { resumeHost } from "../src/index.ts";
import { linkTexts } from "../src/linkFailure.ts";
import { room, settings, world } from "./fixtures/standInHost.ts";

// How long a link may take is the clock's business, not the wall's: the 20 seconds of pairing and opening run on the
// test clock, over a real local relay and a stand-in host that stops answering at a chosen point.

const turn = Effect.promise(() => new Promise<void>((resolve) => setImmediate(resolve)));

describe("the time a host link may take", () => {
  it.effect("gives up after 20 seconds when the host never completes the handshake, and closes", () =>
    Effect.scoped(
      Effect.gen(function* () {
        let joined = 0;
        const { store } = yield* world(() => {
          joined += 1;
        });
        const opening = yield* Effect.forkChild(Effect.flip(resumeHost(store, "host", settings)));
        while (joined === 0) yield* turn;
        yield* turn;
        yield* TestClock.adjust(19_999);
        expect(opening.pollUnsafe()).toBeUndefined();
        yield* TestClock.adjust(1);
        const failure = yield* Fiber.join(opening);
        expect(failure).toMatchObject({ kind: "couldNotOpen", message: linkTexts.timedOut });
      }),
    ),
  );

  it.effect("gives up after 20 seconds when the host never answers its hello, and closes the channel", () =>
    Effect.scoped(
      Effect.gen(function* () {
        let hello = 0;
        let channel: SecureChannel | null = null;
        let closes = 0;
        const { store } = yield* world((carrier, host) => {
          void Effect.runPromise(openResponder(carrier, host, roomPrologue(room))).then((opened) => {
            channel = opened;
            opened.onClose(() => {
              closes += 1;
            });
            opened.onText(() => {
              hello += 1;
            });
          });
        });
        const opening = yield* Effect.forkChild(Effect.flip(resumeHost(store, "host", settings)));
        while (hello === 0) yield* turn;
        yield* TestClock.adjust(19_999);
        expect(opening.pollUnsafe()).toBeUndefined();
        expect(closes).toBe(0);
        yield* TestClock.adjust(1);
        const failure = yield* Fiber.join(opening);
        expect(failure).toMatchObject({ kind: "couldNotOpen", message: linkTexts.timedOut });
        while (closes === 0) yield* turn;
        expect(channel).not.toBeNull();
      }),
    ),
  );
});

describe("what the owner reads when the relay turns the link away", () => {
  const refusedWith = (relayOptions: Parameters<typeof startNodeRelay>[0]) =>
    Effect.scoped(
      Effect.gen(function* () {
        const { store } = yield* world(() => {}, relayOptions);
        return yield* Effect.flip(resumeHost(store, "host", settings));
      }),
    );

  it.effect("says the relay is busy, and that trying again may help, when it limited the connection", () =>
    Effect.gen(function* () {
      const failure = yield* refusedWith({ frameBurst: 0 });
      expect(failure).toMatchObject({ kind: "couldNotOpen", message: linkTexts.busy });
      expect(linkTexts.busy).toBe("The relay is busy. Try again in a moment.");
    }),
  );

  it.effect("says the host has as many devices as the relay allows when the room is full", () =>
    Effect.gen(function* () {
      const failure = yield* refusedWith({ maxClients: 0 });
      expect(failure).toMatchObject({ kind: "couldNotOpen", message: linkTexts.roomFull });
    }),
  );
});
