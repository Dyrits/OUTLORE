import { describe, expect, it } from "@effect/vitest";
import { Deferred, Effect, Fiber } from "effect";
import type { ConnectorBackend } from "../../src/connectors/backend.ts";
import { ConnectorBackends, VaultPort } from "../../src/connectors/index.ts";
import { makeToolListing } from "../../src/connectors/toolListing.ts";
import { calendarEntry, failureOf, fakeBackendOf, fakeVault, testSecret } from "../fixtures/connectorBackend.ts";

describe("opening a connector backend", () => {
  it.live("opens and owns one backend when two callers arrive together", () => {
    const fake = fakeBackendOf([], []);
    let opens = 0;
    const backends = ConnectorBackends.of({
      open: () =>
        Effect.sleep("50 millis").pipe(
          Effect.map(() => {
            opens++;
            return fake.backend;
          }),
        ),
    });
    return Effect.gen(function* () {
      const vault = yield* VaultPort;
      const listing = makeToolListing({ backends, vault });
      yield* Effect.all([listing.openBackend(calendarEntry), listing.openBackend(calendarEntry)], {
        concurrency: "unbounded",
      });
      expect(opens).toBe(1);
      yield* listing.forget(calendarEntry.id);
      expect(fake.state.closes).toBe(1);
    }).pipe(Effect.provide(fakeVault().layer));
  });
});

/** A calendar server whose nth listing waits, then fails or succeeds as scripted. */
const scriptedBackends = (script: ReadonlyArray<{ readonly after: string; readonly isFailing: boolean }>) => {
  let listings = 0;
  const backend: ConnectorBackend = {
    call: () => Effect.fail(failureOf("Failed")),
    close: Effect.void,
    listTools: () => {
      const step = script[listings++] ?? { after: "0 millis", isFailing: false };
      return Effect.sleep(step.after as "10 millis").pipe(
        Effect.andThen(
          step.isFailing
            ? Effect.fail(failureOf("Failed"))
            : Effect.succeed([{ description: "Lists events.", inputSchema: { type: "object" }, name: "list-events" }]),
        ),
      );
    },
  };
  return ConnectorBackends.of({ open: () => Effect.succeed(backend) });
};

const listingWith = (script: ReadonlyArray<{ readonly after: string; readonly isFailing: boolean }>) =>
  Effect.gen(function* () {
    const vault = yield* VaultPort;
    yield* vault.putOrReplace(calendarEntry.id, "API key", "secret");
    return makeToolListing({ backends: scriptedBackends(script), vault });
  });

describe("the failed-listing mark", () => {
  it.live(
    "reports from the listing itself whether it set or cleared the mark, so overlapping listings publish truthfully",
    () =>
      Effect.gen(function* () {
        // Both listings start while no mark is held: the first fails quickly, the second succeeds after the failure.
        const listing = yield* listingWith([
          { after: "10 millis", isFailing: true },
          { after: "60 millis", isFailing: false },
        ]);
        const [failed, listed] = yield* Effect.all([listing.refresh(calendarEntry), listing.refresh(calendarEntry)], {
          concurrency: "unbounded",
        });
        expect(failed).toMatchObject({ _tag: "Failed", markedFailed: true });
        expect(listed).toMatchObject({ _tag: "Listed", clearedFailure: true });
        expect(listing.hasFailedListing(calendarEntry.id)).toBe(false);
        expect(yield* listing.refresh(calendarEntry)).toMatchObject({ _tag: "Listed", clearedFailure: false });
      }).pipe(Effect.provide(fakeVault().layer)),
  );

  it.live("is kept by a reset, which closes the server and drops its tools, and cleared by a forget", () =>
    Effect.gen(function* () {
      const listing = yield* listingWith([{ after: "0 millis", isFailing: true }]);
      expect(yield* listing.refresh(calendarEntry)).toMatchObject({ _tag: "Failed", markedFailed: true });
      yield* listing.reset(calendarEntry.id);
      expect(listing.hasFailedListing(calendarEntry.id)).toBe(true);
      expect(listing.cachedTools(calendarEntry.id)).toEqual([]);
      yield* listing.forget(calendarEntry.id);
      expect(listing.hasFailedListing(calendarEntry.id)).toBe(false);
    }).pipe(Effect.provide(fakeVault().layer)),
  );
});

describe("a listing that began before its connector was forgotten", () => {
  /** A server whose listing waits until the test releases it, then answers as told. */
  const slowServer = (answer: "Failed" | "Listed") => {
    const run = { entered: 0, isReleased: false };
    const backend: ConnectorBackend = {
      call: () => Effect.fail(failureOf("Failed")),
      close: Effect.void,
      listTools: () =>
        Effect.gen(function* () {
          run.entered++;
          while (!run.isReleased) yield* Effect.sleep("5 millis");
          if (answer === "Failed") return yield* Effect.fail(failureOf("Failed"));
          return [{ description: "Lists events.", inputSchema: { type: "object" }, name: "list-events" }];
        }),
    };
    return { backend, run };
  };
  const world = (backend: ConnectorBackend) => {
    const vault = fakeVault();
    vault.put(calendarEntry.id, "API key", testSecret);
    return { backends: ConnectorBackends.of({ open: () => Effect.succeed(backend) }), layer: vault.layer };
  };
  const forgottenMidListing = (answer: "Failed" | "Listed") => {
    const { backend, run } = slowServer(answer);
    const { backends, layer } = world(backend);
    return Effect.gen(function* () {
      const listing = makeToolListing({ backends, vault: yield* VaultPort });
      const fiber = yield* Effect.forkChild(listing.refresh(calendarEntry));
      while (run.entered === 0) yield* Effect.sleep("5 millis");
      // The connector is removed while the server is still answering, and is put back under the same id.
      yield* listing.forget(calendarEntry.id);
      run.isReleased = true;
      const result = yield* Fiber.join(fiber);
      return { listing, result };
    }).pipe(Effect.provide(layer));
  };

  it.live("does not write the tools it listed for the connector that was removed", () =>
    Effect.gen(function* () {
      const { listing, result } = yield* forgottenMidListing("Listed");
      expect(listing.cachedTools(calendarEntry.id)).toEqual([]);
      expect(result).toMatchObject({ _tag: "Listed", isStale: true });
    }),
  );

  it.live("does not mark the connector that replaced it as failed", () =>
    Effect.gen(function* () {
      const { listing, result } = yield* forgottenMidListing("Failed");
      expect(listing.hasFailedListing(calendarEntry.id)).toBe(false);
      expect(result).toMatchObject({ _tag: "Failed", isStale: true, markedFailed: false });
    }),
  );

  it.live("still lets a listing that began after the removal write its tools", () => {
    const { backend, run } = slowServer("Listed");
    run.isReleased = true;
    const { backends, layer } = world(backend);
    return Effect.gen(function* () {
      const listing = makeToolListing({ backends, vault: yield* VaultPort });
      yield* listing.forget(calendarEntry.id);
      yield* listing.refresh(calendarEntry);
      expect(listing.cachedTools(calendarEntry.id).map((tool) => tool.name)).toEqual(["list-events"]);
    }).pipe(Effect.provide(layer));
  });
});

describe("a secret and the backend it is sent through", () => {
  it.live("is never used when the connector was forgotten after the backend was opened", () => {
    // The backend is opened for one installation; before the secret is read the connector is removed (and, in the
    // app, put back at another address). The secret read afterwards belongs to the new installation.
    const calls = { listings: 0 };
    const backend: ConnectorBackend = {
      call: () => Effect.fail(failureOf("Failed")),
      close: Effect.void,
      listTools: () =>
        Effect.sync(() => {
          calls.listings++;
          return [];
        }),
    };
    const fake = fakeVault();
    fake.put(calendarEntry.id, "API key", testSecret);
    return Effect.gen(function* () {
      const base = yield* VaultPort;
      const gate = yield* Deferred.make<void>();
      const reached = { value: false };
      const slow: VaultPort["Service"] = {
        ...base,
        withSecret: (connector, kind, use) =>
          Effect.sync(() => {
            reached.value = true;
          }).pipe(Effect.andThen(Deferred.await(gate)), Effect.andThen(base.withSecret(connector, kind, use))),
      };
      const listing = makeToolListing({
        backends: ConnectorBackends.of({ open: () => Effect.succeed(backend) }),
        vault: slow,
      });
      const fiber = yield* Effect.forkChild(listing.refresh(calendarEntry));
      while (!reached.value) yield* Effect.sleep("5 millis");
      yield* listing.forget(calendarEntry.id);
      yield* Deferred.succeed(gate, void 0);
      const result = yield* Fiber.join(fiber);
      expect(calls.listings).toBe(0);
      expect(result).toMatchObject({ _tag: "Failed", isStale: true });
    }).pipe(Effect.provide(fake.layer));
  });
});
