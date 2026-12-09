import { afterEach, describe, expect, it, vi } from "vitest";
import type { OpenTransport } from "../../../apps/app/src/foundation/transport.ts";
import { createHostWatcher } from "../../../apps/app/src/realms/hostWatcher.ts";
import { hostLinkCodes } from "../../../packages/controller/src/index.ts";

// How many connections the app's own watcher makes in a day, on a simulated clock and a fake link (realm-workspaces
// task 57): no network, so these count what the code does, not what a relay does to it.

const day = 24 * 60 * 60 * 1000;
const answer = JSON.stringify({ _tag: "Success", id: "watch", value: { realms: [] } });

afterEach(() => vi.useRealTimers());

/** Runs the watcher for a simulated day over links that do what `play` says, and counts those it opened. */
const connectionsInADay = async (play: Parameters<typeof playedBy>[0]) => {
  vi.useFakeTimers();
  let opened = 0;
  const watcher = createHostWatcher({
    onReport: () => {},
    openTransport: () => {
      opened += 1;
      return playedBy(play);
    },
  });
  watcher.setHosts(["studio"]);
  await vi.advanceTimersByTimeAsync(day);
  watcher.dispose();
  return opened;
};

const playedBy =
  (play: (handlers: Parameters<OpenTransport>[0]) => void): OpenTransport =>
  (handlers) => {
    setTimeout(() => play(handlers), 0);
    return { close: () => {}, isOpen: true, send: () => {} };
  };

describe("counting a watch link's connections over a simulated day", () => {
  it("tries a host that stays off 153 times", async () => {
    const opened = await connectionsInADay((handlers) =>
      handlers.onClose(hostLinkCodes.couldNotOpen, "The host is not connected right now."),
    );
    console.log("host off all day:", opened);
    expect(opened).toBe(153);
  });

  it("reconnects 856 times if something on the way closes every link after 100 s", async () => {
    const opened = await connectionsInADay((handlers) => {
      handlers.onOpen();
      handlers.onText(answer);
      setTimeout(() => handlers.onClose(1006, ""), 100_000);
    });
    console.log("closed after 100 s each time:", opened);
    expect(opened).toBe(856);
  });
});
