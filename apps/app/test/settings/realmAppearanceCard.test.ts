import { RealmId } from "@outlore/contracts";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { createMemoryCardStorage } from "../../src/realms/realmCards";
import { RealmProvider } from "../../src/realms/realmContext";
import { createRealmStore } from "../../src/realms/realmStore";
import { RealmAppearanceCard } from "../../src/settings/realmAppearanceCard";
import { connectFakeHost, flush, makeRealm } from "../fixtures/fakeRealmHost";

const lab = makeRealm({ id: "lab", name: "Lab" });
const den = makeRealm({ id: "den", name: "Den" });

const refusedWindow = async () => {
  const host = await connectFakeHost("host-a", [lab, den], { shouldRejectUpdate: true });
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
  await flush();
  store.getSnapshot().updateActiveLook("Dark");
  await flush();
  const markupOf = (realm: typeof lab) =>
    renderToStaticMarkup(
      createElement(RealmProvider, { store }, createElement(RealmAppearanceCard, { client: host.client, realm })),
    );
  const close = () => {
    store.dispose();
    host.client.close();
  };
  return { activeRealmId: RealmId.make(store.getSnapshot().activeRealmId), close, markupOf };
};

describe("showing a refused appearance change on a Realm's own card", () => {
  it("says why on the card of the Realm the owner is in", async () => {
    const window = await refusedWindow();
    expect(window.activeRealmId).toBe(lab.id);
    expect(window.markupOf(lab)).toContain("Read-only host");
    window.close();
  });

  it("says nothing on another Realm's card", async () => {
    const window = await refusedWindow();
    expect(window.markupOf(den)).not.toContain("Read-only host");
    window.close();
  });
});
