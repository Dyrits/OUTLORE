import { Effect, Semaphore } from "effect";
import type {
  BackendFailure,
  BackendTool,
  ConnectorBackend,
  ConnectorBackends,
  ConnectorErrorClass,
} from "./backend.ts";
import { type CatalogEntry, entryAtInstance, isToolName } from "./catalog.ts";
import { redactedTools } from "./connectorErrors.ts";
import { makeCredentialRunner } from "./credentials.ts";
import type { SecretMissing, VaultPort, VaultUnavailable } from "./vaultPort.ts";

// A connector's server and what it last listed (connectors blueprint, Gateway: the listing is "read from the backend's `tools/list` cached per connector and refreshed on install, on a failed call and at each turn start").

/** A failure of a call or a listing, whichever part of it failed: the server, a missing secret, or the Vault. */
export type CredentialedFailure = BackendFailure | SecretMissing | VaultUnavailable;

/** What a failure comes to: the public class, whether the server answered with something the adapter cannot read (class Failed), and whether it is the server that refused the credentials. */
export const failureOutcomeOf = (
  failure: CredentialedFailure,
): { errorClass: ConnectorErrorClass; isFailed: boolean; isRefused: boolean } =>
  failure._tag === "BackendFailure"
    ? { errorClass: failure.class, isFailed: failure.class === "Failed", isRefused: failure.class === "Disconnected" }
    : // A missing secret or an unreadable Vault is not a refusal by the server: the connector shows what it lacks, and nothing is written for it, since the state is read again each time.
      { errorClass: "Disconnected", isFailed: false, isRefused: false };

/** The tools a server listed that a thread may be offered by name. */
const usableNamesOf = (tools: ReadonlyArray<BackendTool>) => {
  const seen = new Set<string>();
  return tools.filter((tool) => {
    if (!isToolName(tool.name) || seen.has(tool.name)) return false;
    seen.add(tool.name);
    return true;
  });
};

/** The result of asking a server for its tools; each says whether it changed the failed-listing mark, read at the moment it did, so overlapping listings of one connector publish what happened and not what they saw when they began. */
export type Listing =
  | {
      readonly _tag: "Listed";
      readonly tools: ReadonlyArray<BackendTool>;
      readonly clearedFailure: boolean;
      /** Whether the connector was forgotten while this listing was under way: its answer is about what was forgotten, and nothing may act on it. */
      readonly isStale: boolean;
    }
  | {
      readonly _tag: "Failed";
      readonly failure: CredentialedFailure;
      readonly markedFailed: boolean;
      /** Whether the connector was forgotten while this listing was under way: its answer is about what was forgotten, and nothing may act on it. */
      readonly isStale: boolean;
    };

/** The servers opened so far and the tools each last listed. */
export const makeToolListing = (dependencies: {
  readonly backends: ConnectorBackends["Service"];
  readonly vault: VaultPort["Service"];
  /** The address of a connector's own server chosen at install, or null for its default; absent, every connector is at its default. */
  readonly readInstanceUrl?: (connectorId: string) => Effect.Effect<string | null>;
}) => {
  const { backends, vault } = dependencies;
  const readInstanceUrl = dependencies.readInstanceUrl ?? (() => Effect.succeed(null));
  const opened = new Map<string, ConnectorBackend>();
  const cache = new Map<string, ReadonlyArray<BackendTool>>();
  // Connectors whose last listing failed in class Failed: kept in memory only, so a listing that works clears it without the owner doing anything.
  const failedListings = new Set<string>();
  // How many times each connector was forgotten (removed, or refused): a listing that began before answers about what was forgotten, so it must not write the state of what replaced the connector under its id.
  const generations = new Map<string, number>();
  const generationOf = (connectorId: string) => generations.get(connectorId) ?? 0;
  const opening = Semaphore.makeUnsafe(1);

  const openBackend = (entry: CatalogEntry) =>
    opening.withPermit(
      Effect.uninterruptibleMask((restore) =>
        Effect.suspend(() => {
          const existing = opened.get(entry.id);
          if (existing !== undefined) return Effect.succeed(existing);
          return restore(
            readInstanceUrl(entry.id).pipe(
              Effect.flatMap((instanceUrl) => backends.open(entryAtInstance(entry, instanceUrl))),
            ),
          ).pipe(Effect.tap((backend) => Effect.sync(() => void opened.set(entry.id, backend))));
        }),
      ),
    );

  const { withCredentials } = makeCredentialRunner({ generationOf, openBackend, vault });

  /** Asks the server for its tools again, keeping them on success and forgetting them on failure. */
  const refresh = (entry: CatalogEntry): Effect.Effect<Listing> =>
    Effect.suspend(() => {
      const generation = generationOf(entry.id);
      const isCurrent = () => generationOf(entry.id) === generation;
      return withCredentials(entry, (backend, secret, redactionSecrets, auth) =>
        backend.listTools(secret, auth).pipe(Effect.map((tools) => redactedTools(tools, redactionSecrets))),
      ).pipe(
        Effect.map((tools): Listing => {
          const usable = usableNamesOf(tools);
          if (!isCurrent()) return { _tag: "Listed", clearedFailure: false, isStale: true, tools: usable };
          cache.set(entry.id, usable);
          const clearedFailure = failedListings.delete(entry.id);
          return { _tag: "Listed", clearedFailure, isStale: false, tools: usable };
        }),
        Effect.catch((failure) =>
          Effect.sync((): Listing => {
            if (!isCurrent()) return { _tag: "Failed", failure, isStale: true, markedFailed: false };
            cache.delete(entry.id);
            // An unreachable server says nothing about an earlier unreadable answer: the mark stays until a listing succeeds or the connector is forgotten.
            const markedFailed = failureOutcomeOf(failure).isFailed && !failedListings.has(entry.id);
            if (markedFailed) failedListings.add(entry.id);
            return { _tag: "Failed", failure, isStale: false, markedFailed };
          }),
        ),
      );
    });

  const reset = (connectorId: string, isForgetting: boolean) =>
    opening.withPermit(
      Effect.suspend(() => {
        const backend = opened.get(connectorId);
        opened.delete(connectorId);
        cache.delete(connectorId);
        if (isForgetting) {
          generations.set(connectorId, generationOf(connectorId) + 1);
          failedListings.delete(connectorId);
        }
        return backend === undefined ? Effect.void : backend.close;
      }),
    );

  return {
    /** The tools the server last listed, empty before it has. */
    cachedTools: (connectorId: string): ReadonlyArray<BackendTool> => cache.get(connectorId) ?? [],
    /** Closes the server and forgets what it listed and whether its listing failed, as a connector is removed. */
    forget: (connectorId: string) => reset(connectorId, true),
    /** Whether the server's last listing failed in class Failed: it answered, but not with a list the adapter can read. */
    hasFailedListing: (connectorId: string): boolean => failedListings.has(connectorId),
    openBackend,
    refresh,
    /** Closes the server and drops its tools so the next listing opens afresh, and keeps the failed-listing mark: only a listing that works clears it. */
    reset: (connectorId: string) => reset(connectorId, false),
    withCredentials,
  };
};

/** The tool listing of the connectors, as the gateway uses it. */
export type ToolListing = ReturnType<typeof makeToolListing>;
