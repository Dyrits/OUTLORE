import { describe, expect, it } from "@effect/vitest";
import { Effect } from "effect";
import type { ConnectorBackend } from "../../src/connectors/backend.ts";
import { ConnectorBackends, VaultPort } from "../../src/connectors/index.ts";
import { makeToolListing } from "../../src/connectors/toolListing.ts";
import { calendarEntry, failureOf, fakeBackendOf, fakeVault } from "../fixtures/connectorBackend.ts";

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
