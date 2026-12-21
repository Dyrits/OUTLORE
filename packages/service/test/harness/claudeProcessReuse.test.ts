import { mkdirSync, symlinkSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "@effect/vitest";
import { Deferred, Effect, Layer, Redacted } from "effect";
import { ConnectorGateway } from "../../src/connectors/index.ts";
import { unknownToolAnswer } from "../../src/core/index.ts";
import { withClaude } from "../fixtures/claude.ts";
import { addKeyAccount, protectedCustody, startOn } from "../fixtures/keyAccounts.ts";
import { call, muteQuestAnswers, sendTo, settle, temporary } from "../fixtures/service.ts";
import { idleWith } from "../fixtures/standIns.ts";

// When a kept Claude Code process serves the next turn, and when it is started again (provider-accounts, CHG-1006).

/** A gateway with no tools, whose turns wait for their tool list once `hold` is called, until `released`. */
const heldGateway = Effect.gen(function* () {
  const waiting = yield* Deferred.make<void>();
  const released = yield* Deferred.make<void>();
  let isHolding = false;
  const layer = Layer.succeed(ConnectorGateway, {
    beginTurn: () =>
      Effect.suspend(() =>
        isHolding
          ? Deferred.succeed(waiting, undefined).pipe(Effect.andThen(Deferred.await(released)), Effect.as([]))
          : Effect.succeed([]),
      ),
    call: (_threadId, name) => Effect.succeed(unknownToolAnswer(name)),
    endTurn: () => Effect.void,
    listingFor: () => Effect.succeed([]),
  });
  const hold = () => {
    isHolding = true;
  };
  return { hold, layer, released, waiting };
});

describe("reusing a kept Claude Code process", () => {
  it.live("starts again with the new key when it is replaced while a turn waits for its tools", () =>
    Effect.gen(function* () {
      const gateway = yield* heldGateway;
      const { layer, starts } = withClaude({ connectorGateway: gateway.layer, keyCustodies: [protectedCustody()] });
      yield* Effect.gen(function* () {
        yield* muteQuestAnswers;
        const { id } = yield* addKeyAccount("zai", "Z.ai plan", "old-key");
        const started = yield* startOn(id, "One");
        yield* settle(started.missionId, idleWith(1));
        gateway.hold();
        yield* sendTo(started.threadId, "Two");
        yield* Deferred.await(gateway.waiting);
        yield* call({ _tag: "ReplaceAccountKey", accountId: id, key: Redacted.make("new-key") });
        yield* Deferred.succeed(gateway.released, undefined);
        yield* settle(started.missionId, idleWith(2));
        expect(starts().map((start) => start.token)).toEqual(["old-key", "new-key"]);
      }).pipe(Effect.provide(layer));
    }),
  );

  it.live("keeps one process for a folder that lies below a linked one", () => {
    const home = temporary("outlore-linked-");
    mkdirSync(join(home, "real"));
    symlinkSync(join(home, "real"), join(home, "alias"));
    const { layer, starts } = withClaude({
      keyCustodies: [protectedCustody()],
      scratchRoot: join(home, "alias", "missions"),
    });
    return Effect.gen(function* () {
      const { id } = yield* addKeyAccount("zai", "Z.ai plan", "same-key");
      const started = yield* startOn(id, "One");
      yield* settle(started.missionId, idleWith(1));
      yield* sendTo(started.threadId, "Two");
      yield* settle(started.missionId, idleWith(2));
      expect(starts()).toHaveLength(1);
    }).pipe(Effect.provide(layer));
  });
});
