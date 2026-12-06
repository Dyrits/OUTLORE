import type { ErrorKind, Request, ResultOf } from "@outlore/contracts";
import { useEffect, useState } from "react";
import { messageOf, type ServiceClient } from "./client";
import { RequestFailed, requestKeyOf } from "./requestSharing";

type QueryEntry = {
  data: unknown | null;
  error: string | null;
  /** The kind of the service's refusal behind `error`; null when the failure did not come from the service. */
  errorKind: ErrorKind | null;
  isLoading: boolean;
  listeners: Set<() => void>;
  shouldRefresh: boolean;
  request: Request;
  serialized: string | null;
  unsubscribe: (() => void) | null;
};

const queryCaches = new WeakMap<ServiceClient, Map<string, QueryEntry>>();

const cacheFor = (client: ServiceClient) => {
  let cache = queryCaches.get(client);
  if (cache === undefined) {
    cache = new Map();
    queryCaches.set(client, cache);
  }
  return cache;
};

const serializedOf = (value: unknown): string | null => {
  try {
    return JSON.stringify(value);
  } catch {
    return null;
  }
};

const notify = (entry: QueryEntry) => {
  for (const listener of entry.listeners) listener();
};

const loadEntry = async (client: ServiceClient, entry: QueryEntry) => {
  if (entry.isLoading) {
    entry.shouldRefresh = true;
    return;
  }
  entry.isLoading = true;
  do {
    entry.shouldRefresh = false;
    try {
      const value = await client.request(entry.request);
      const nextSerialized = serializedOf(value);
      // Keep the previous object identity when the payload is unchanged so unaffected panels skip re-rendering.
      if (nextSerialized === null || entry.serialized !== nextSerialized || entry.error !== null) {
        entry.data = value;
        entry.serialized = nextSerialized;
        entry.error = null;
        entry.errorKind = null;
        notify(entry);
      }
    } catch (reason) {
      const nextError = messageOf(reason);
      const nextKind = reason instanceof RequestFailed ? reason.error.kind : null;
      if (entry.error !== nextError || entry.errorKind !== nextKind) {
        entry.error = nextError;
        entry.errorKind = nextKind;
        notify(entry);
      }
    }
  } while (entry.listeners.size > 0 && entry.shouldRefresh);
  entry.isLoading = false;
};

const entryFor = (client: ServiceClient, request: Request, key: string): QueryEntry => {
  const cache = cacheFor(client);
  let entry = cache.get(key);
  if (entry === undefined) {
    entry = {
      data: null,
      error: null,
      errorKind: null,
      isLoading: false,
      listeners: new Set(),
      request,
      serialized: null,
      shouldRefresh: false,
      unsubscribe: null,
    };
    cache.set(key, entry);
  } else {
    entry.request = request;
  }
  return entry;
};

/** Stops the shared subscription once no hook listens, after the commit's cleanups and remounts (Strict Mode's) have settled. */
const releaseWhenUnused = (entry: QueryEntry) => {
  queueMicrotask(() => {
    if (entry.listeners.size > 0 || entry.unsubscribe === null) return;
    entry.unsubscribe();
    entry.unsubscribe = null;
  });
};

const noSnapshot = { data: null, error: null, errorKind: null };
/** Maps each query snapshot object to the request identity that produced it, keeping the snapshot shape unchanged. */
const snapshotIdentities = new WeakMap<object, string | null>();

const makeSnapshot = <T>(
  identity: string | null,
  data: T | null,
  error: string | null,
  errorKind: ErrorKind | null,
) => {
  if (identity === null && data === null && error === null && errorKind === null) return noSnapshot;
  const created = { data, error, errorKind };
  snapshotIdentities.set(created, identity);
  return created;
};

/**
 * Runs a query now and again after every committed change, sharing one subscription and retaining unchanged results per client and request.
 * A null request reads nothing and shows no data, for a panel with nothing to ask yet.
 */
export function useServiceQuery<R extends Request>(client: ServiceClient, request: R | null) {
  const identity = request === null ? null : requestKeyOf(request);
  const readCached = (key: string | null) => {
    const cached = key === null ? undefined : queryCaches.get(client)?.get(key);
    return makeSnapshot<ResultOf<R["_tag"]>>(
      key,
      (cached?.data ?? null) as ResultOf<R["_tag"]> | null,
      cached?.error ?? null,
      cached?.errorKind ?? null,
    );
  };
  const [snapshot, setSnapshot] = useState<{
    data: ResultOf<R["_tag"]> | null;
    error: string | null;
    errorKind: ErrorKind | null;
  }>(() => readCached(identity));

  // biome-ignore lint/correctness/useExhaustiveDependencies: identity is the canonical form of request.
  useEffect(() => {
    if (request === null || identity === null) {
      setSnapshot((previous) =>
        previous.data === null && previous.error === null && previous.errorKind === null ? previous : noSnapshot,
      );
      return;
    }
    const current = entryFor(client, request, identity);
    const sync = () => {
      const nextData = current.data as ResultOf<R["_tag"]> | null;
      const nextError = current.error;
      const nextKind = current.errorKind;
      setSnapshot((previous) =>
        (snapshotIdentities.get(previous) ?? null) === identity &&
        previous.data === nextData &&
        previous.error === nextError &&
        previous.errorKind === nextKind
          ? previous
          : makeSnapshot(identity, nextData, nextError, nextKind),
      );
    };
    sync();
    current.listeners.add(sync);
    if (current.unsubscribe === null) {
      current.unsubscribe = client.subscribe(() => {
        void loadEntry(client, current);
      }, request._tag);
      void loadEntry(client, current);
    } else if (current.data === null && !current.isLoading) {
      void loadEntry(client, current);
    }
    return () => {
      current.listeners.delete(sync);
      if (current.listeners.size === 0) releaseWhenUnused(current);
    };
  }, [client, identity]);

  const refresh = () => {
    if (identity === null) return;
    const current = queryCaches.get(client)?.get(identity);
    if (current !== undefined) void loadEntry(client, current);
  };

  // Never expose a previous request's data or error on the first render after the identity changes.
  const current = (snapshotIdentities.get(snapshot) ?? null) === identity ? snapshot : readCached(identity);
  return { ...current, refresh };
}
