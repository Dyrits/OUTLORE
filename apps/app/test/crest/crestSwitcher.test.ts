import { defaultRealmCrest, defaultRealmTheme, RealmId } from "@outlore/contracts";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { CrestSwitcher } from "../../src/crest/crestSwitcher";
import { createMemoryCardStorage, type RealmCard } from "../../src/realms/realmCards";
import { RealmProvider } from "../../src/realms/realmContext";
import { createRealmStore } from "../../src/realms/realmStore";
import { buttonOf, mount } from "../fixtures/mountedScreen";

const card: RealmCard = {
  crest: defaultRealmCrest,
  hostId: "desk",
  hostName: "Desk",
  id: RealmId.make("iskios"),
  isReachable: true,
  look: "System",
  name: "Iskios",
  position: 0,
  theme: defaultRealmTheme,
};

describe("the sidebar's Realm row", () => {
  it("says the host it shows, though every Realm is on that host", async () => {
    const store = createRealmStore(
      { client: null, hostId: null, hostName: "Desk", isReachable: true, knownHostKeys: null, onChooseHost: () => {} },
      createMemoryCardStorage(),
    );
    const row = createElement(CrestSwitcher, {
      activeRealm: card,
      onAddRealm: () => {},
      realms: [card],
      switchRealm: () => {},
    });
    const page = await mount(createElement(RealmProvider, { store }, row));
    expect(() => buttonOf(page, "Realm Iskios — Desk")).not.toThrow();
  });
});
