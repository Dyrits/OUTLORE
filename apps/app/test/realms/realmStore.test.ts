import { RealmId } from "@outlore/contracts";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { crestKeyOf } from "../../src/crest";
import { palettes } from "../../src/foundation/palettes";
import { createMemoryCardStorage, saveHostRealmCards } from "../../src/realms/realmCards";
import { RealmProvider } from "../../src/realms/realmContext";
import { createRealmStore } from "../../src/realms/realmStore";
import { RealmThemeBridge } from "../../src/realms/realmThemeBridge";
import { ConnectingScreen } from "../../src/shell/connectingScreen";
import { connectFakeHost, flush, makeRealm } from "../fixtures/fakeRealmHost";
import { PillAndThemeProbe } from "../fixtures/pillAndThemeProbe";

describe("switching Realms and hosts across fake host links", () => {
  it("switches Realms on one host without reconnecting and feeds useRealms cards into CrestPill and ThemeProvider", async () => {
    const storage = createMemoryCardStorage();
    const chosenHosts: Array<string | null> = [];
    const hostA = await connectFakeHost("host-a", [
      makeRealm({ id: "iskios", look: "Dark", name: "Iskios", position: 0, theme: { _tag: "Classic", name: "One" } }),
      makeRealm({
        crest: { number: 210 },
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
