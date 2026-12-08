import { RealmId, type RealmWatchCard } from "@outlore/contracts";
import { act, createElement, useEffect } from "react";
import { afterEach, describe, expect, it } from "vitest";
import type { OpenTransport, TransportHandlers } from "../../src/foundation/transport";
import { createMemoryCardStorage } from "../../src/realms/realmCards";
import { RealmProvider, useRealms } from "../../src/realms/realmContext";
import type { RealmContextValue } from "../../src/realms/realmStoreTypes";
import type { HostWatchSource } from "../../src/realms/useHostWatch";
import { connectFakeHost, flush, makeRealm } from "../fixtures/fakeRealmHost";
import { createStandInRoot, type StandInRoot } from "../fixtures/standInRoot";

// The window's watch links with fake clients (realm-workspaces task 55): one per host but the selected one, what they
// show, and that an unreachable host never leads to a request to another host.

const cardOf = (id: string, needsOwner: number): RealmWatchCard => ({
  crest: { emblem: "tower", hue: 20 },
  id: RealmId.make(id),
  look: "Dark",
  name: `Realm ${id}`,
  needsOwner,
  position: 0,
  theme: { _tag: "Classic", name: "Iskios" },
});

/** Watch transports per host id (null for this computer), each answered or closed by the test. */
const fakeWatchLinks = () => {
  const links: Array<{ hostId: string | null; handlers: TransportHandlers; sent: string[] }> = [];
  const open =
    (hostId: string | null): OpenTransport =>
    (handlers) => {
      const link = { handlers, hostId, sent: [] as string[] };
      links.push(link);
      queueMicrotask(handlers.onOpen);
      return { close: () => {}, isOpen: true, send: (text) => link.sent.push(text) };
    };
  const latest = (hostId: string | null) => links.filter((link) => link.hostId === hostId).at(-1);
  return { latest, links, open };
};

/** Draws nothing and hands each commit's Realm state to the test. */
function Probe({ onView }: { readonly onView: (view: RealmContextValue) => void }) {
  const realms = useRealms();
  useEffect(() => {
    onView(realms);
  });
  return null;
}

let root: StandInRoot | null = null;
afterEach(() => {
  root?.unmount();
  root = null;
});

const mount = async (selectedHostId: string, hosts: HostWatchSource["hosts"], isBrowser = false) => {
  const selected = await connectFakeHost(selectedHostId, [makeRealm({ id: "iskios", name: "Iskios" })]);
  const watch = fakeWatchLinks();
  const views: RealmContextValue[] = [];
  root = createStandInRoot();
  // The stand-in window has no events of its own; the watch listens to none here.
  Reflect.set(globalThis.window, "addEventListener", () => {});
  Reflect.set(globalThis.window, "removeEventListener", () => {});
  const source: HostWatchSource = { computerName: "Desk", hosts, isBrowser, openWatchTransport: watch.open };
  root.render(
    createElement(
      RealmProvider,
      {
        client: selected.client,
        hostId: selectedHostId,
        hostName: "Studio",
        isReachable: true,
        knownHostKeys: new Set([...hosts.map((host) => host.id), "local"]),
        onChooseHost: () => {},
        storage: createMemoryCardStorage(),
        watch: source,
      },
      createElement(Probe, { onView: (view: RealmContextValue) => views.push(view) }),
    ),
  );
  await act(flush);
  return { selected, view: () => views.at(-1), watch };
};

const hosts = [
  { id: "studio", name: "Studio" },
  { id: "laptop", name: "Laptop" },
];

describe("watching the hosts the window does not show", () => {
  it("opens one watch link to each other host and to this computer, none to the selected host", async () => {
    const { watch } = await mount("studio", hosts);
    expect(watch.links.map((link) => link.hostId)).toEqual(["laptop", null]);
    expect(watch.links.flatMap((link) => link.sent)).toEqual([
      JSON.stringify({ id: "watch", request: { _tag: "WatchRealms" } }),
      JSON.stringify({ id: "watch", request: { _tag: "WatchRealms" } }),
    ]);
  });

  it("opens none to a computer of its own from a browser", async () => {
    const { watch } = await mount("studio", hosts, true);
    expect(watch.links.map((link) => link.hostId)).toEqual(["laptop"]);
  });

  it("shows a watched host's Crests and counts, and dims them with the reason once it is unreachable", async () => {
    const { view, watch } = await mount("studio", hosts);
    await act(async () => {
      watch
        .latest("laptop")
        ?.handlers.onText(JSON.stringify({ _tag: "Success", id: "watch", value: { realms: [cardOf("garden", 2)] } }));
      await flush();
    });
    expect(view()?.realms.find((card) => card.hostId === "laptop")).toMatchObject({
      hostName: "Laptop",
      id: "garden",
      isReachable: true,
    });
    expect(view()?.needsOwner.get("laptop/garden")).toBe(2);
    await act(async () => {
      watch.latest("laptop")?.handlers.onClose(4000, "The host is not connected right now.");
      await flush();
    });
    expect(view()?.realms.find((card) => card.hostId === "laptop")?.isReachable).toBe(false);
    expect(view()?.hostFailures.get("laptop")).toBe("The host is not connected right now.");
  });

  it("never sends the selected host a request because a watched host is unreachable", async () => {
    const { selected, watch } = await mount("studio", hosts);
    const before = [...selected.requests];
    await act(async () => {
      watch.latest("laptop")?.handlers.onClose(4000, "The host is not connected right now.");
      watch.latest(null)?.handlers.onClose(1006, "");
      await flush();
    });
    expect(selected.requests).toEqual(before);
    expect(watch.links.every((link) => link.hostId !== "studio")).toBe(true);
  });
});
