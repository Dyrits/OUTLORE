import type { RealmWatchCard } from "@outlore/contracts";
import { RealmId } from "@outlore/contracts";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { hostLinkCodes } from "../../src/foundation/hosts";
import type { OpenTransport, TransportHandlers } from "../../src/foundation/transport";
import { createHostWatcher, type HostWatchReport } from "../../src/realms/hostWatcher";

// The watch links with a fake client per host (realm-workspaces task 55): what each asks, what it reports, and how its
// tries are paced on fake timers.

const cardOf = (id: string, needsOwner: number): RealmWatchCard => ({
  crest: { number: 21 },
  id: RealmId.make(id),
  look: "Dark",
  name: id,
  needsOwner,
  position: 0,
  theme: { _tag: "Classic", name: "Iskios" },
});

/** One transport the watcher opened: the host it leads to, what it sent, and the host's side of it. */
type FakeLink = {
  readonly hostKey: string;
  readonly sent: string[];
  isClosed: boolean;
  readonly handlers: TransportHandlers;
};

/** Hosts behind fake transports: each link opens at once, and a test answers, pushes or closes it by hand. */
const fakeHosts = () => {
  const links: FakeLink[] = [];
  const openTransport =
    (hostKey: string): OpenTransport =>
    (handlers) => {
      const link: FakeLink = { handlers, hostKey, isClosed: false, sent: [] };
      links.push(link);
      queueMicrotask(handlers.onOpen);
      return {
        close: () => {
          link.isClosed = true;
        },
        isOpen: true,
        send: (text) => link.sent.push(text),
      };
    };
  const latest = (hostKey: string) => links.filter((link) => link.hostKey === hostKey).at(-1);
  return {
    answer: (hostKey: string, realms: ReadonlyArray<RealmWatchCard>) =>
      latest(hostKey)?.handlers.onText(JSON.stringify({ _tag: "Success", id: "watch", value: { realms } })),
    close: (hostKey: string, code = 1006, reason = "") => latest(hostKey)?.handlers.onClose(code, reason),
    links,
    opened: (hostKey: string) => links.filter((link) => link.hostKey === hostKey).length,
    openTransport,
    push: (hostKey: string, frame: object) => latest(hostKey)?.handlers.onText(JSON.stringify(frame)),
  };
};

const settle = () => vi.advanceTimersByTimeAsync(0);

let reports: HostWatchReport[] = [];
beforeEach(() => {
  vi.useFakeTimers();
  reports = [];
});
afterEach(() => {
  vi.useRealTimers();
});

const watching = (hostKeys: ReadonlyArray<string>) => {
  const hosts = fakeHosts();
  const watcher = createHostWatcher({ onReport: (report) => reports.push(report), openTransport: hosts.openTransport });
  watcher.setHosts(hostKeys);
  return { hosts, watcher };
};

describe("watching other hosts", () => {
  it("asks each host WatchRealms and nothing else, and reports its cards and counts as they come", async () => {
    const { hosts } = watching(["studio", "laptop"]);
    await settle();
    expect(hosts.links.map((link) => [link.hostKey, link.sent.map((text) => JSON.parse(text))])).toEqual([
      ["studio", [{ id: "watch", request: { _tag: "WatchRealms" } }]],
      ["laptop", [{ id: "watch", request: { _tag: "WatchRealms" } }]],
    ]);
    hosts.answer("studio", [cardOf("iskios", 0)]);
    hosts.push("studio", { _tag: "RealmWatch", realms: [cardOf("iskios", 2)] });
    // Anything else a host sent would be ignored.
    hosts.push("studio", { _tag: "Changed", sequence: 4 });
    expect(reports).toEqual([
      { hostKey: "studio", isReachable: true, realms: [cardOf("iskios", 0)] },
      { hostKey: "studio", isReachable: true, realms: [cardOf("iskios", 2)] },
    ]);
  });

  it("never sends a request to another host because one host is unreachable", async () => {
    const { hosts } = watching(["studio", "laptop"]);
    await settle();
    hosts.answer("laptop", [cardOf("iskios", 1)]);
    for (let failure = 0; failure < 8; failure += 1) {
      hosts.close("studio");
      await vi.advanceTimersByTimeAsync(600_000);
    }
    expect(hosts.opened("studio")).toBe(9);
    expect(hosts.opened("laptop")).toBe(1);
    expect(hosts.links.filter((link) => link.hostKey === "laptop").flatMap((link) => link.sent)).toHaveLength(1);
    expect(reports.filter((report) => report.hostKey === "laptop")).toHaveLength(1);
  });

  it("tries an unreachable host again after 1 s, then 2 s, then 4 s, and says it is unreachable", async () => {
    const { hosts } = watching(["studio"]);
    await settle();
    hosts.close("studio", hostLinkCodes.couldNotOpen, "The host is not connected right now.");
    expect(reports.at(-1)).toEqual({
      failure: "The host is not connected right now.",
      hostKey: "studio",
      isReachable: false,
    });
    await vi.advanceTimersByTimeAsync(999);
    expect(hosts.opened("studio")).toBe(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(hosts.opened("studio")).toBe(2);
    hosts.close("studio");
    await vi.advanceTimersByTimeAsync(1_999);
    expect(hosts.opened("studio")).toBe(2);
    await vi.advanceTimersByTimeAsync(1);
    expect(hosts.opened("studio")).toBe(3);
    hosts.close("studio");
    await vi.advanceTimersByTimeAsync(4_000);
    expect(hosts.opened("studio")).toBe(4);
  });

  it("waits at most 10 minutes between tries", async () => {
    const { hosts } = watching(["studio"]);
    await settle();
    for (let failure = 0; failure < 12; failure += 1) {
      hosts.close("studio");
      await vi.advanceTimersByTimeAsync(600_000);
    }
    expect(hosts.opened("studio")).toBe(13);
  });

  it("stops trying a host that refused this installation or runs another release, saying why", async () => {
    const { hosts } = watching(["studio", "laptop"]);
    await settle();
    hosts.close("studio", hostLinkCodes.refused, "This device was disconnected from the host.");
    hosts.close("laptop", hostLinkCodes.otherRelease, "The host runs 0.3.2.");
    await vi.advanceTimersByTimeAsync(3_600_000);
    expect(hosts.links).toHaveLength(2);
    expect(reports).toEqual([
      { failure: "This device was disconnected from the host.", hostKey: "studio", isReachable: false },
      { failure: "The host runs 0.3.2.", hostKey: "laptop", isReachable: false },
    ]);
  });

  it("says what the host answered when it could not count, and tries it again later", async () => {
    const { hosts } = watching(["studio"]);
    await settle();
    hosts.push("studio", {
      _tag: "Failure",
      error: { kind: "ExecutionFailure", message: "The Realms could not be counted." },
      id: "watch",
    });
    expect(reports).toEqual([{ failure: "The Realms could not be counted.", hostKey: "studio", isReachable: false }]);
    await vi.advanceTimersByTimeAsync(1_000);
    expect(hosts.opened("studio")).toBe(2);
  });

  it("stops trying a host that refused the watch request, saying why in its words", async () => {
    const { hosts } = watching(["studio"]);
    await settle();
    hosts.push("studio", {
      _tag: "Failure",
      error: { kind: "AccessRefused", message: "A watching link can only watch." },
      id: "watch",
    });
    await vi.advanceTimersByTimeAsync(3_600_000);
    expect(hosts.opened("studio")).toBe(1);
    expect(reports).toEqual([{ failure: "A watching link can only watch.", hostKey: "studio", isReachable: false }]);
  });

  it("tries a waiting host at once when the network returns", async () => {
    const { hosts, watcher } = watching(["studio"]);
    await settle();
    for (let failure = 0; failure < 5; failure += 1) {
      hosts.close("studio");
      await vi.advanceTimersByTimeAsync(600_000);
    }
    hosts.close("studio");
    watcher.wake();
    expect(hosts.opened("studio")).toBe(7);
  });

  it("closes the links once the window has been hidden 10 minutes, and opens them when it shows", async () => {
    const { hosts, watcher } = watching(["studio"]);
    await settle();
    hosts.answer("studio", [cardOf("iskios", 0)]);
    watcher.setHidden(true);
    await vi.advanceTimersByTimeAsync(599_999);
    expect(hosts.links[0]?.isClosed).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(hosts.links[0]?.isClosed).toBe(true);
    // A link the app closed itself does not dim the Crest, and nothing tries it while hidden.
    await vi.advanceTimersByTimeAsync(3_600_000);
    expect(hosts.opened("studio")).toBe(1);
    expect(reports).toHaveLength(1);
    watcher.setHidden(false);
    await settle();
    expect(hosts.opened("studio")).toBe(2);
    expect(hosts.links[1]?.sent).toHaveLength(1);
  });

  it("keeps the links of a window hidden for less than 10 minutes", async () => {
    const { hosts, watcher } = watching(["studio"]);
    await settle();
    watcher.setHidden(true);
    await vi.advanceTimersByTimeAsync(300_000);
    watcher.setHidden(false);
    await vi.advanceTimersByTimeAsync(600_000);
    expect(hosts.links[0]?.isClosed).toBe(false);
    expect(hosts.opened("studio")).toBe(1);
  });

  it("closes the link of a host no longer watched, and tries it no more", async () => {
    const { hosts, watcher } = watching(["studio", "laptop"]);
    await settle();
    hosts.close("studio");
    watcher.setHosts(["laptop"]);
    await vi.advanceTimersByTimeAsync(600_000);
    expect(hosts.opened("studio")).toBe(1);
    expect(hosts.links[0]?.isClosed).toBe(true);
    expect(hosts.links[1]?.isClosed).toBe(false);
  });
});
