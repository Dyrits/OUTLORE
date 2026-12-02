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
  readonly requests: Request[];
  readonly setRealms: (next: ReadonlyArray<Realm>) => void;
};

/** Builds a real ServiceClient over an in-memory fake transport serving ListRealms and UpdateRealm. */
async function connectFakeHost(
  hostId: string | null,
  initialRealms: ReadonlyArray<Realm>,
  options: { readonly shouldRejectUpdate?: boolean } = {},
): Promise<FakeHost> {
  let realms = [...initialRealms];
  const requests: Request[] = [];
  let handlers: TransportHandlers | null = null;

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
          if (options.shouldRejectUpdate === true) {
            queueMicrotask(() =>
              handlers?.onText(
                JSON.stringify({
                  _tag: "Failure",
                  error: { kind: "ExecutionFailure", message: "Read-only host" },
                  id: frame.id,
                }),
              ),
            );
            return;
          }
          const change = frame.request;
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
          queueMicrotask(() => handlers?.onText(JSON.stringify({ _tag: "Success", id: frame.id, value: updated })));
        }
      },
    };
  };

  const client = await ServiceClient.connectThrough(open, hostId);
  return {
    client,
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
    expect(markup.match(/aria-label="Iskios"/g)).toHaveLength(2);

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
    expect(markup).toContain('aria-label="Home"');
    expect(markup).toContain('aria-label="Lab (unreachable)"');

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
