import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { createMemoryCardStorage } from "../../src/realms/realmCards";
import { RealmProvider } from "../../src/realms/realmContext";
import { createRealmStore } from "../../src/realms/realmStore";
import { BorderlandsConnectorsCard } from "../../src/settings/borderlandsConnectorsCard";
import { connectFakeHost, flush, makeRealm } from "../fixtures/fakeRealmHost";

describe("naming the Realm whose Borderlands connectors the Workshop changes", () => {
  it("offers no choices until the host lists the Realm, then names it", async () => {
    const host = await connectFakeHost("host-a", [makeRealm({ id: "work", name: "Work" })], { shouldDeferList: true });
    const store = createRealmStore(
      {
        client: host.client,
        hostId: "host-a",
        hostName: "Studio Mac",
        isReachable: true,
        knownHostKeys: new Set(["host-a"]),
        onChooseHost: () => {},
      },
      createMemoryCardStorage(),
    );
    store.start();
    const render = () =>
      renderToStaticMarkup(
        createElement(RealmProvider, { store }, createElement(BorderlandsConnectorsCard, { client: host.client })),
      );
    await flush();
    expect(render()).toContain("Waiting for the host to list its Realms");

    host.deferredLists[0]?.();
    await flush();

    expect(render()).toContain("Which connectors a quest of Work starts with");
    expect(render()).not.toContain("Waiting for the host to list its Realms");
    store.dispose();
    host.client.close();
  });
});
