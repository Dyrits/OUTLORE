import { defaultRealmId, type Realm, RealmId, type Request } from "@outlore/contracts";
import type { OpenTransport, TransportHandlers } from "@outlore/controller";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Text } from "react-native";
import { describe, expect, it } from "vitest";
import { CrestPill, crestKeyOf, crestPillRealmsOf } from "../../src/crest";
import { ServiceClient } from "../../src/foundation/client";
import { palettes } from "../../src/foundation/palettes";
import { themeStorageKeys, useTheme } from "../../src/foundation/themeContext";
import { deviceAppearanceToAdopt, markDeviceThemeAdopted } from "../../src/realms/adoptDeviceTheme";
import {
  createMemoryCardStorage,
  localHostKey,
  readCachedRealmCards,
  saveHostRealmCards,
} from "../../src/realms/realmCards";
import { RealmProvider, useRealms } from "../../src/realms/realmContext";
import { createRealmStore } from "../../src/realms/realmStore";
import { RealmThemeBridge } from "../../src/realms/realmThemeBridge";
import { ConnectingScreen } from "../../src/shell/connectingScreen";

const makeRealm = (overrides: Omit<Partial<Realm>, "id"> & { readonly id: string; readonly name: string }): Realm => ({
  archivedAt: null,
  createdAt: 1_700_000_000_000,
  crest: { emblem: "compass", hue: 38 },
  defaultCompanion: null,
  look: "System",
  position: 0,
  presets: null,
  theme: { _tag: "Classic", name: "Iskios" },
  ...overrides,
  id: RealmId.make(overrides.id),
});

type FakeHost = {
  readonly client: ServiceClient;
  readonly deferredUpdates: ReadonlyArray<{
    readonly change: Extract<Request, { readonly _tag: "UpdateRealm" }>;
    readonly reject: (message?: string) => void;
    readonly resolve: () => void;
  }>;
  readonly requests: Request[];
  readonly setRealms: (next: ReadonlyArray<Realm>) => void;
};

/** Builds a real ServiceClient over an in-memory fake transport serving ListRealms and UpdateRealm. */
async function connectFakeHost(
  hostId: string | null,
  initialRealms: ReadonlyArray<Realm>,
  options: { readonly shouldDeferUpdate?: boolean; readonly shouldRejectUpdate?: boolean } = {},
): Promise<FakeHost> {
  let realms = [...initialRealms];
  const requests: Request[] = [];
  let handlers: TransportHandlers | null = null;

  const deferredUpdates: Array<{
    readonly change: Extract<Request, { readonly _tag: "UpdateRealm" }>;
    readonly reject: (message?: string) => void;
    readonly resolve: () => void;
  }> = [];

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
          queueMicrotask(() => handlers?.onText(JSON.stringify({ _tag: "Success", id: frame.id, value: realms })));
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
    deferredUpdates,
    requests,
    setRealms: (next) => {
      realms = [...next];
    },
  };
}

const flush = async () => {
  for (let tick = 0; tick < 6; tick += 1) await Promise.resolve();
};

function PillAndThemeProbe() {
  const { activeRealm, realms, switchRealm } = useRealms();
  const { colors, scheme } = useTheme();
  return createElement(
    "div",
    null,
    createElement(Text, null, `theme:${scheme}:${colors.page}:${activeRealm.hostId}/${activeRealm.id}`),
    createElement(CrestPill, {
      activeKey: crestKeyOf(activeRealm),
      onSelectRealm: (key) => {
        const match = realms.find((card) => crestKeyOf(card) === key);
        if (match !== undefined) switchRealm(match);
      },
      realms: crestPillRealmsOf(realms),
    }),
  );
}

describe("switching Realms and hosts across fake host links", () => {
  it("switches Realms on one host without reconnecting and feeds useRealms cards into CrestPill and ThemeProvider", async () => {
    const storage = createMemoryCardStorage();
    const chosenHosts: Array<string | null> = [];
    const hostA = await connectFakeHost("host-a", [
      makeRealm({ id: "iskios", look: "Dark", name: "Iskios", position: 0, theme: { _tag: "Classic", name: "One" } }),
      makeRealm({
        crest: { emblem: "castle", hue: 210 },
        id: "work",
        look: "Light",
        name: "Work",
        position: 1,
        theme: { _tag: "Classic", name: "Flexoki" },
      }),
    ]);

    const store = createRealmStore(
      {
        client: hostA.client,
        hostId: "host-a",
        hostName: "Studio Mac",
        isReachable: true,
        knownHostKeys: new Set(["host-a"]),
        onChooseHost: (next) => chosenHosts.push(next),
      },
      storage,
    );
    store.start();
    await flush();

    const beforeMarkup = renderToStaticMarkup(
      createElement(RealmProvider, { store }, createElement(RealmThemeBridge, null, createElement(PillAndThemeProbe))),
    );
    expect(beforeMarkup).toContain(`theme:dark:${palettes.one.dark.page}:host-a/iskios`);
    expect(beforeMarkup).toContain('aria-label="Iskios"');
    expect(beforeMarkup).toContain('aria-label="Work"');

    const workCard = store.getSnapshot().realms.find((card) => card.id === RealmId.make("work"));
    expect(workCard).toBeDefined();
    if (workCard !== undefined) store.getSnapshot().switchRealm(workCard);

    expect(chosenHosts).toEqual([]);
    const afterMarkup = renderToStaticMarkup(
      createElement(RealmProvider, { store }, createElement(RealmThemeBridge, null, createElement(PillAndThemeProbe))),
    );
    expect(afterMarkup).toContain(`theme:light:${palettes.flexoki.light.page}:host-a/work`);

    store.dispose();
    hostA.client.close();
  });

  it("keeps two hosts that both have an iskios Realm distinct and switches host links cleanly", async () => {
    const storage = createMemoryCardStorage();
    const chosenHosts: Array<string | null> = [];
    const hostA = await connectFakeHost("host-a", [
      makeRealm({
        id: "iskios",
        look: "Dark",
        name: "Iskios",
        position: 0,
        theme: { _tag: "Classic", name: "Catppuccin" },
      }),
    ]);
    const hostB = await connectFakeHost("host-b", [
      makeRealm({
        id: "iskios",
        look: "Light",
        name: "Iskios",
        position: 0,
        theme: { _tag: "Classic", name: "Flexoki" },
      }),
    ]);

    const store = createRealmStore(
      {
        client: hostA.client,
        hostId: "host-a",
        hostName: "Studio Mac",
        isReachable: true,
        knownHostKeys: new Set(["host-a", "host-b"]),
        onChooseHost: (next) => chosenHosts.push(next),
      },
      storage,
    );
    store.start();
    await flush();

    // Connect host B so both hosts' iskios cards live on this device.
    store.setConnection({
      client: hostB.client,
      hostId: "host-b",
      hostName: "Office Mini",
      isReachable: true,
      knownHostKeys: new Set(["host-a", "host-b"]),
      onChooseHost: (next) => chosenHosts.push(next),
    });
    await flush();

    const snapshot = store.getSnapshot();
    expect(snapshot.realms.map((card) => crestKeyOf(card))).toEqual(["host-b/iskios", "host-a/iskios"]);
    expect(snapshot.activeRealm.hostId).toBe("host-b");

    const markup = renderToStaticMarkup(
      createElement(RealmProvider, { store }, createElement(RealmThemeBridge, null, createElement(PillAndThemeProbe))),
    );
    expect(markup).toContain(`theme:light:${palettes.flexoki.light.page}:host-b/iskios`);
    expect(markup).toContain('aria-label="Iskios — Office Mini"');
    expect(markup).toContain('aria-label="Iskios — Studio Mac"');

    // Switching to host A's iskios invokes onChooseHost("host-a").
    const hostAIskios = snapshot.realms.find((card) => card.hostId === "host-a");
    if (hostAIskios !== undefined) snapshot.switchRealm(hostAIskios);
    expect(chosenHosts).toEqual(["host-a"]);

    store.dispose();
    hostA.client.close();
    hostB.client.close();
  });

  it("shows the unreachable Realm screen with Retry and the Crest pill without touching another host", async () => {
    const storage = createMemoryCardStorage();
    const hostA = await connectFakeHost("host-a", [
      makeRealm({ id: "iskios", look: "Dark", name: "Home", position: 0, theme: { _tag: "Classic", name: "One" } }),
    ]);
    saveHostRealmCards(
      "host-b",
      "Office Mini",
      [
        makeRealm({
          id: "lab",
          look: "Dark",
          name: "Lab",
          position: 0,
          theme: { _tag: "Classic", name: "TokyoNight" },
        }),
      ],
      storage,
    );

    const store = createRealmStore(
      {
        client: hostA.client,
        hostId: "host-a",
        hostName: "Home Mac",
        isReachable: true,
        knownHostKeys: new Set(["host-a", "host-b"]),
        onChooseHost: () => {},
      },
      storage,
    );
    store.start();
    await flush();
    const hostARequestCount = hostA.requests.length;

    // Switch to unreachable host B: client is null and isReachable is false.
    store.setConnection({
      client: null,
      hostId: "host-b",
      hostName: "Office Mini",
      isReachable: false,
      knownHostKeys: new Set(["host-a", "host-b"]),
      onChooseHost: () => {},
    });
    await flush();

    // No request goes to host A while viewing unreachable host B.
    expect(hostA.requests).toHaveLength(hostARequestCount);
    expect(store.getSnapshot().isUnreachable).toBe(true);

    const markup = renderToStaticMarkup(
      createElement(
        RealmProvider,
        { store },
        createElement(
          RealmThemeBridge,
          null,
          createElement(ConnectingScreen, {
            addHostDialog: null,
            hostId: "host-b",
            hosts: [],
            onChooseHost: () => {},
            onOpenAddHost: () => {},
            onRetry: () => {},
            openUpdateLink: () => Promise.reject(new Error("unused")),
            status: {
              canPair: false,
              canRetry: true,
              canUseComputer: true,
              failure: "Could not reach the host.",
              hasReleaseMismatch: false,
              isRetrying: false,
              kind: "connecting",
              message: "Could not reach the host.",
            },
          }),
        ),
      ),
    );
    expect(markup).toContain("Lab&#x27;s host is unreachable");
    expect(markup).toContain("Retry");
    expect(markup).toContain('aria-label="Home — Home Mac"');
    expect(markup).toContain('aria-label="Lab — Office Mini (unreachable)"');

    store.dispose();
    hostA.client.close();
  });
});

describe("adopting the device's stored theme into the default Realm once", () => {
  it("adopts a stored theme and Look into seeded Iskios once and never re-adopts after", async () => {
    const storage = createMemoryCardStorage({
      [themeStorageKeys.look]: "dark",
      [themeStorageKeys.theme]: "catppuccin",
    });
    const seeded = makeRealm({ id: defaultRealmId, look: "System", name: "Iskios" });
    expect(deviceAppearanceToAdopt(localHostKey, [seeded], storage)).toEqual({
      kind: "adopt",
      look: "Dark",
      realmId: defaultRealmId,
      theme: { _tag: "Classic", name: "Catppuccin" },
    });

    const host = await connectFakeHost(null, [seeded]);
    const store = createRealmStore(
      {
        client: host.client,
        hostId: null,
        hostName: "This computer",
        isReachable: true,
        knownHostKeys: new Set([localHostKey]),
        onChooseHost: () => {},
      },
      storage,
    );
    store.start();
    await flush();

    const updateRequests = host.requests.filter((request) => request._tag === "UpdateRealm");
    expect(updateRequests).toEqual([
      {
        _tag: "UpdateRealm",
        look: "Dark",
        realmId: defaultRealmId,
        theme: { _tag: "Classic", name: "Catppuccin" },
      },
    ]);
    expect(store.getSnapshot().activeRealm.theme).toEqual({ _tag: "Classic", name: "Catppuccin" });
    expect(store.getSnapshot().activeRealm.look).toBe("Dark");

    // Even if Iskios returns to the seeded values later, the device never adopts again.
    expect(deviceAppearanceToAdopt(localHostKey, [seeded], storage)).toBeNull();

    store.dispose();
    host.client.close();
  });

  it("leaves a non-seeded Iskios alone and skips when the device stored nothing", () => {
    const withDeviceChoice = createMemoryCardStorage({ [themeStorageKeys.theme]: "flexoki" });
    const customized = makeRealm({
      id: defaultRealmId,
      look: "Dark",
      name: "Iskios",
      theme: { _tag: "Classic", name: "RosePine" },
    });
    expect(deviceAppearanceToAdopt(localHostKey, [customized], withDeviceChoice)).toEqual({ kind: "skip" });
    markDeviceThemeAdopted(localHostKey, withDeviceChoice);
    expect(deviceAppearanceToAdopt(localHostKey, [customized], withDeviceChoice)).toBeNull();

    const emptyDevice = createMemoryCardStorage();
    const seeded = makeRealm({ id: defaultRealmId, look: "System", name: "Iskios" });
    expect(deviceAppearanceToAdopt(localHostKey, [seeded], emptyDevice)).toEqual({ kind: "skip" });
  });
});

describe("pruning cached Realm cards when paired hosts change", () => {
  it("keeps cached cards while the host list is loading and prunes unpaired hosts once loaded", () => {
    const storage = createMemoryCardStorage();
    saveHostRealmCards("host-a", "Studio", [makeRealm({ id: "iskios", name: "Iskios" })], storage);
    saveHostRealmCards("host-gone", "Old Laptop", [makeRealm({ id: "old", name: "Old" })], storage);

    const store = createRealmStore(
      {
        client: null,
        hostId: null,
        hostName: "This computer",
        isReachable: true,
        knownHostKeys: null,
        onChooseHost: () => {},
      },
      storage,
    );
    store.start();

    // Still loading (knownHostKeys is null): nothing pruned yet.
    expect(readCachedRealmCards(storage).map((card) => card.hostId)).toEqual(["host-a", "host-gone"]);

    // Empty set never wipes storage either.
    store.setConnection({
      client: null,
      hostId: null,
      hostName: "This computer",
      isReachable: true,
      knownHostKeys: new Set(),
      onChooseHost: () => {},
    });
    expect(readCachedRealmCards(storage).map((card) => card.hostId)).toEqual(["host-a", "host-gone"]);

    // Once loaded with local + host-a, host-gone is pruned from storage and memory.
    store.setConnection({
      client: null,
      hostId: null,
      hostName: "This computer",
      isReachable: true,
      knownHostKeys: new Set([localHostKey, "host-a"]),
      onChooseHost: () => {},
    });
    expect(readCachedRealmCards(storage).map((card) => card.hostId)).toEqual(["host-a"]);
    expect(store.getSnapshot().realms.map((card) => card.hostId)).toEqual(["host-a"]);

    store.dispose();
  });
});

describe("falling back to the device theme before any Realm card is known", () => {
  it("uses the single ThemeProvider's device fallback when no card exists for the active host", () => {
    const storage = createMemoryCardStorage();
    const store = createRealmStore(
      {
        client: null,
        hostId: null,
        hostName: "This computer",
        isReachable: true,
        knownHostKeys: null,
        onChooseHost: () => {},
      },
      storage,
    );
    expect(store.getSnapshot().hasActiveRealmCard).toBe(false);
    const markup = renderToStaticMarkup(
      createElement(
        RealmProvider,
        { store },
        createElement(
          RealmThemeBridge,
          { initialLook: "Light", initialTheme: { _tag: "Classic", name: "RosePine" } },
          createElement(PillAndThemeProbe),
        ),
      ),
    );
    expect(markup).toContain(`theme:light:${palettes["rose-pine"].light.page}:local/iskios`);
    store.dispose();
  });
});

describe("reconciling overlapping Realm appearance updates", () => {
  it("keeps a newer repeated Dark choice when the first Dark request fails", async () => {
    const storage = createMemoryCardStorage();
    const host = await connectFakeHost(
      "host-a",
      [makeRealm({ id: "iskios", look: "System", name: "Iskios", position: 0 })],
      { shouldDeferUpdate: true },
    );
    const store = createRealmStore(
      {
        client: host.client,
        hostId: "host-a",
        hostName: "Studio Mac",
        isReachable: true,
        knownHostKeys: new Set(["host-a"]),
        onChooseHost: () => {},
      },
      storage,
    );
    store.start();
    await flush();

    store.getSnapshot().updateActiveLook("Dark");
    store.getSnapshot().updateActiveLook("Light");
    store.getSnapshot().updateActiveLook("Dark");
    await flush();

    expect(host.deferredUpdates).toHaveLength(3);
    expect(store.getSnapshot().activeRealm.look).toBe("Dark");

    // Rejection of the first Dark must not undo the newer Dark or flash a failure banner.
    host.deferredUpdates[0]?.reject("First Dark failed");
    await flush();
    expect(store.getSnapshot().activeRealm.look).toBe("Dark");
    expect(store.getSnapshot().appearanceFailure).toBeNull();

    // Success of the middle Light records confirmed state without overwriting the newer optimistic Dark.
    host.deferredUpdates[1]?.resolve();
    await flush();
    expect(store.getSnapshot().activeRealm.look).toBe("Dark");

    // If the third Dark then fails, rollback lands on the last confirmed Light rather than System.
    host.deferredUpdates[2]?.reject("Third Dark failed");
    await flush();
    expect(store.getSnapshot().activeRealm.look).toBe("Light");
    expect(store.getSnapshot().appearanceFailure).toContain("Third Dark failed");

    store.dispose();
    host.client.close();
  });

  it("reconciles back to the last confirmed state when two overlapping appearance updates both fail", async () => {
    const storage = createMemoryCardStorage();
    const host = await connectFakeHost(
      "host-a",
      [makeRealm({ id: "iskios", look: "System", name: "Iskios", position: 0 })],
      { shouldDeferUpdate: true },
    );
    const store = createRealmStore(
      {
        client: host.client,
        hostId: "host-a",
        hostName: "Studio Mac",
        isReachable: true,
        knownHostKeys: new Set(["host-a"]),
        onChooseHost: () => {},
      },
      storage,
    );
    store.start();
    await flush();

    store.getSnapshot().updateActiveLook("Dark");
    store.getSnapshot().updateActiveLook("Light");
    await flush();

    expect(host.deferredUpdates).toHaveLength(2);

    // First failure is stale while Light is still pending.
    host.deferredUpdates[0]?.reject("Dark refused");
    await flush();
    expect(store.getSnapshot().activeRealm.look).toBe("Light");
    expect(store.getSnapshot().appearanceFailure).toBeNull();

    // Second failure must restore the last confirmed System look, not the first rejected Dark look.
    host.deferredUpdates[1]?.reject("Light refused");
    await flush();
    expect(store.getSnapshot().activeRealm.look).toBe("System");
    expect(store.getSnapshot().appearanceFailure).toContain("Light refused");

    store.dispose();
    host.client.close();
  });
});

describe("preserving in-memory Realm state when storage refuses writes", () => {
  it("keeps both hosts' cards and active Realm selections in memory with a no-op storage", async () => {
    const noopStorage = { getItem: () => null, setItem: () => {} };
    const hostA = await connectFakeHost("host-a", [
      makeRealm({ id: "iskios", name: "Iskios", position: 0 }),
      makeRealm({ id: "work", name: "Work", position: 1 }),
    ]);
    const hostB = await connectFakeHost("host-b", [
      makeRealm({ id: "iskios", name: "Iskios", position: 0 }),
      makeRealm({ id: "lab", name: "Lab", position: 1 }),
    ]);

    const store = createRealmStore(
      {
        client: hostA.client,
        hostId: "host-a",
        hostName: "Studio Mac",
        isReachable: true,
        knownHostKeys: new Set(["host-a", "host-b"]),
        onChooseHost: () => {},
      },
      noopStorage,
    );
    store.start();
    await flush();

    const workCard = store.getSnapshot().realms.find((card) => card.id === RealmId.make("work"));
    expect(workCard).toBeDefined();
    if (workCard !== undefined) store.getSnapshot().switchRealm(workCard);
    expect(store.getSnapshot().activeRealmId).toBe(RealmId.make("work"));

    // Connect host B and switch to its Lab Realm.
    store.setConnection({
      client: hostB.client,
      hostId: "host-b",
      hostName: "Office Mini",
      isReachable: true,
      knownHostKeys: new Set(["host-a", "host-b"]),
      onChooseHost: () => {},
    });
    await flush();

    const labCard = store.getSnapshot().realms.find((card) => card.id === RealmId.make("lab"));
    expect(labCard).toBeDefined();
    if (labCard !== undefined) store.getSnapshot().switchRealm(labCard);
    expect(store.getSnapshot().activeRealmId).toBe(RealmId.make("lab"));
    expect(store.getSnapshot().realms.map((card) => `${card.hostId}/${card.id}`)).toEqual([
      "host-b/iskios",
      "host-b/lab",
      "host-a/iskios",
      "host-a/work",
    ]);

    // Switching back to host A recalls host A's memory-only selection and keeps host B's cards.
    store.setConnection({
      client: hostA.client,
      hostId: "host-a",
      hostName: "Studio Mac",
      isReachable: true,
      knownHostKeys: new Set(["host-a", "host-b"]),
      onChooseHost: () => {},
    });
    await flush();
    expect(store.getSnapshot().activeRealmId).toBe(RealmId.make("work"));
    expect(store.getSnapshot().realms.map((card) => `${card.hostId}/${card.id}`)).toEqual([
      "host-a/iskios",
      "host-a/work",
      "host-b/iskios",
      "host-b/lab",
    ]);

    store.dispose();
    hostA.client.close();
    hostB.client.close();
  });
});
