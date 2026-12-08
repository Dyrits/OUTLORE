import { defaultRealmId } from "@outlore/contracts";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { palettes } from "../../src/foundation/palettes";
import { themeStorageKeys } from "../../src/foundation/themeContext";
import { deviceAppearanceToAdopt, markDeviceThemeAdopted } from "../../src/realms/adoptDeviceTheme";
import { createMemoryCardStorage, localHostKey } from "../../src/realms/realmCards";
import { RealmProvider } from "../../src/realms/realmContext";
import { createRealmStore } from "../../src/realms/realmStore";
import { RealmThemeBridge } from "../../src/realms/realmThemeBridge";
import { connectFakeHost, flush, makeRealm } from "../fixtures/fakeRealmHost";
import { PillAndThemeProbe } from "../fixtures/pillAndThemeProbe";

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
        shouldRequireSeededAppearance: true,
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

  it("adopts the base of an older build's Custom theme when the device stored no slug or Look", () => {
    const storage = createMemoryCardStorage({
      [themeStorageKeys.themeRecord]: '{"_tag":"Custom","base":"Flexoki","contrast":0.5,"hue":210,"intensity":0.7}',
    });
    const seeded = makeRealm({ id: defaultRealmId, look: "System", name: "Iskios" });
    expect(deviceAppearanceToAdopt(localHostKey, [seeded], storage)).toEqual({
      kind: "adopt",
      look: "System",
      realmId: defaultRealmId,
      theme: { _tag: "Classic", name: "Flexoki" },
    });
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

  it("adopts a legacy Custom theme record without a slug or Look as its base Classic theme", async () => {
    const storage = createMemoryCardStorage({
      [themeStorageKeys.themeRecord]: JSON.stringify({ _tag: "Custom", base: "Flexoki" }),
    });
    const seeded = makeRealm({ id: defaultRealmId, look: "System", name: "Iskios" });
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
        look: "System",
        realmId: defaultRealmId,
        shouldRequireSeededAppearance: true,
        theme: { _tag: "Classic", name: "Flexoki" },
      },
    ]);

    store.dispose();
    host.client.close();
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
