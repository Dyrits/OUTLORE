import { defaultRealmTheme, type InboxRowKind, type Realm, RealmId, type Request } from "@outlore/contracts";
import type { OpenTransport, TransportHandlers } from "@outlore/controller";
import { ServiceClient } from "../../src/foundation/client";

/** A host Realm with seeded appearance, overridden field by field. */
export const makeRealm = (
  overrides: Omit<Partial<Realm>, "id"> & { readonly id: string; readonly name: string },
): Realm => ({
  archivedAt: null,
  createdAt: 1_700_000_000_000,
  crest: { number: 6 },
  defaultCompanion: null,
  look: "System",
  position: 0,
  presets: null,
  theme: defaultRealmTheme,
  ...overrides,
  id: RealmId.make(overrides.id),
});

const inboxRowOf = (kind: InboxRowKind, index: number) => ({
  at: 1_700_000_000_000,
  count: 1,
  kind,
  messageId: null,
  missionId: `quest-${index}`,
  outpostId: null,
  questionId: null,
  suggestionId: null,
  targetKind: "Quest",
  threadId: `thread-${index}`,
  title: `Item ${index}`,
});

/** A fake host: its client, the requests it received, and the answers a test releases by hand. */
export type FakeHost = {
  readonly client: ServiceClient;
  readonly deferredUpdates: ReadonlyArray<{
    readonly change: Extract<Request, { readonly _tag: "UpdateRealm" }>;
    readonly reject: (message?: string) => void;
    readonly resolve: () => void;
  }>;
  readonly deferredLists: ReadonlyArray<() => void>;
  /** The answers to StartEmptyQuest, each opening a quest named after the order its request arrived in. */
  readonly deferredStarts: ReadonlyArray<() => void>;
  /** Announces a change, so the client asks for what it subscribed to again. */
  readonly pushChange: () => void;
  readonly requests: Request[];
  /**
   * Sets what waits in one Realm's Inbox, one row per kind; a Realm never set has an empty one, and one set to null is
   * an Inbox the host fails to read.
   */
  readonly setInbox: (realmId: string, kinds: ReadonlyArray<InboxRowKind> | null) => void;
  readonly setRealms: (next: ReadonlyArray<Realm>) => void;
};

/** Builds a real ServiceClient over an in-memory fake transport serving ListRealms, UpdateRealm, and StartEmptyQuest. */
export async function connectFakeHost(
  hostId: string | null,
  initialRealms: ReadonlyArray<Realm>,
  options: {
    /** How many of the first ListRealms requests the host refuses. */
    readonly refusedListCount?: number;
    readonly shouldDeferList?: boolean;
    /** Holds a refused start with the deferred answers, so a test chooses when the refusal arrives. */
    readonly shouldDeferRefusal?: boolean;
    readonly shouldDeferUpdate?: boolean;
    readonly shouldRejectStart?: boolean;
    readonly shouldRejectUpdate?: boolean;
  } = {},
): Promise<FakeHost> {
  let realms = [...initialRealms];
  const requests: Request[] = [];
  const inboxes = new Map<string, ReadonlyArray<InboxRowKind> | null>();
  let handlers: TransportHandlers | null = null;

  const deferredUpdates: Array<{
    readonly change: Extract<Request, { readonly _tag: "UpdateRealm" }>;
    readonly reject: (message?: string) => void;
    readonly resolve: () => void;
  }> = [];

  const deferredLists: Array<() => void> = [];
  const deferredStarts: Array<() => void> = [];
  let sequence = 0;

  const open: OpenTransport = (nextHandlers) => {
    handlers = nextHandlers;
    queueMicrotask(nextHandlers.onOpen);
    return {
      close: () => {},
      isOpen: true,
      send: (raw) => {
        const frame = JSON.parse(raw) as { readonly id: string; readonly request: Request };
        requests.push(frame.request);
        if (frame.request._tag === "ListRealms") {
          if (requests.filter((request) => request._tag === "ListRealms").length <= (options.refusedListCount ?? 0)) {
            const error = { kind: "ExecutionFailure", message: "The Realms could not be read" };
            queueMicrotask(() => handlers?.onText(JSON.stringify({ _tag: "Failure", error, id: frame.id })));
            return;
          }
          // A deferred answer carries the Realms as they were when the request arrived.
          const listed = realms;
          const answer = () => handlers?.onText(JSON.stringify({ _tag: "Success", id: frame.id, value: listed }));
          if (options.shouldDeferList === true) deferredLists.push(answer);
          else queueMicrotask(answer);
          return;
        }
        if (frame.request._tag === "ReadInbox") {
          const kinds = inboxes.has(frame.request.realmId) ? (inboxes.get(frame.request.realmId) ?? null) : [];
          if (kinds === null) {
            const error = { kind: "ExecutionFailure", message: "The Inbox could not be read" };
            queueMicrotask(() => handlers?.onText(JSON.stringify({ _tag: "Failure", error, id: frame.id })));
            return;
          }
          const rows = kinds.map(inboxRowOf);
          queueMicrotask(() => handlers?.onText(JSON.stringify({ _tag: "Success", id: frame.id, value: { rows } })));
          return;
        }
        if (frame.request._tag === "StartEmptyQuest") {
          if (options.shouldRejectStart === true) {
            const error = { kind: "ExecutionFailure", message: "No room for a quest" };
            const refuse = () => handlers?.onText(JSON.stringify({ _tag: "Failure", error, id: frame.id }));
            if (options.shouldDeferRefusal === true) deferredStarts.push(refuse);
            else queueMicrotask(refuse);
            return;
          }
          const missionId = `quest-${deferredStarts.length + 1}`;
          const value = { missionId, threadId: `top-${missionId}` };
          deferredStarts.push(() => handlers?.onText(JSON.stringify({ _tag: "Success", id: frame.id, value })));
          return;
        }
        if (frame.request._tag === "UpdateRealm") {
          const change = frame.request;
          const sendFailure = (message = "Read-only host") => {
            handlers?.onText(
              JSON.stringify({
                _tag: "Failure",
                error: { kind: "ExecutionFailure", message },
                id: frame.id,
              }),
            );
          };
          const sendSuccess = () => {
            realms = realms.map((realm) =>
              realm.id === change.realmId
                ? {
                    ...realm,
                    ...(change.look !== undefined ? { look: change.look } : {}),
                    ...(change.theme !== undefined ? { theme: change.theme } : {}),
                  }
                : realm,
            );
            const updated = realms.find((realm) => realm.id === change.realmId);
            handlers?.onText(JSON.stringify({ _tag: "Success", id: frame.id, value: updated }));
          };
          if (options.shouldDeferUpdate === true) {
            deferredUpdates.push({ change, reject: sendFailure, resolve: sendSuccess });
            return;
          }
          if (options.shouldRejectUpdate === true) {
            queueMicrotask(() => sendFailure());
            return;
          }
          queueMicrotask(sendSuccess);
        }
      },
    };
  };

  const client = await ServiceClient.connectThrough(open, hostId);
  return {
    client,
    deferredLists,
    deferredStarts,
    deferredUpdates,
    pushChange: () => {
      sequence += 1;
      handlers?.onText(JSON.stringify({ _tag: "Changed", sequence }));
    },
    requests,
    setInbox: (realmId, kinds) => {
      inboxes.set(realmId, kinds);
    },
    setRealms: (next) => {
      realms = [...next];
    },
  };
}

/** Lets queued answers and their handlers run. */
export const flush = async () => {
  for (let tick = 0; tick < 6; tick += 1) await Promise.resolve();
};
