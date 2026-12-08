import { describe, expect, it } from "vitest";
import { hostLinkCodes } from "../../src/foundation/hosts";
import {
  answeredWatchLink,
  initialWatchLink,
  watchedHostsOf,
  watchLinkAfterClose,
  watchRetryDelayOf,
} from "../../src/realms/hostWatch";
import { localHostKey } from "../../src/realms/realmCards";

const hosts = [
  { id: "studio", name: "Studio" },
  { id: "laptop", name: "Laptop" },
];

describe("choosing which hosts to watch", () => {
  it("watches every paired host but the selected one, and not this computer while it is selected", () => {
    expect(
      watchedHostsOf({ computerName: "Desk", hasLocalService: true, hosts, isMobileApp: false, selectedHostId: null }),
    ).toEqual([
      { hostKey: "studio", hostName: "Studio" },
      { hostKey: "laptop", hostName: "Laptop" },
    ]);
  });

  it("watches this computer's service too while a remote host is selected", () => {
    expect(
      watchedHostsOf({
        computerName: "Desk",
        hasLocalService: true,
        hosts,
        isMobileApp: false,
        selectedHostId: "studio",
      }),
    ).toEqual([
      { hostKey: "laptop", hostName: "Laptop" },
      { hostKey: localHostKey, hostName: "Desk" },
    ]);
  });

  it("watches no computer of its own from a browser, which has none", () => {
    expect(
      watchedHostsOf({
        computerName: "This browser",
        hasLocalService: false,
        hosts,
        isMobileApp: false,
        selectedHostId: "studio",
      }),
    ).toEqual([{ hostKey: "laptop", hostName: "Laptop" }]);
  });

  it("watches nothing from the phone app", () => {
    expect(
      watchedHostsOf({
        computerName: "Phone",
        hasLocalService: false,
        hosts,
        isMobileApp: true,
        selectedHostId: "studio",
      }),
    ).toEqual([]);
  });
});

describe("pacing a watch link's tries", () => {
  it("doubles from 1 s to 10 minutes and stays there", () => {
    expect([1, 2, 3, 4, 10, 11, 20].map(watchRetryDelayOf)).toEqual([
      1_000, 2_000, 4_000, 8_000, 512_000, 600_000, 600_000,
    ]);
  });

  it("waits to try again after a link closes, counting the failures in a row", () => {
    const once = watchLinkAfterClose(
      initialWatchLink,
      hostLinkCodes.couldNotOpen,
      "The host is not connected right now.",
    );
    const twice = watchLinkAfterClose(once, 1006, "");
    expect(once).toEqual({ failure: "The host is not connected right now.", failures: 1, phase: "waiting" });
    expect(twice).toEqual({ failure: "The host could not be reached.", failures: 2, phase: "waiting" });
  });

  it("starts the count over once the host answers", () => {
    expect(answeredWatchLink).toEqual({ failure: null, failures: 0, phase: "open" });
    expect(watchLinkAfterClose(answeredWatchLink, 1006, "").failures).toBe(1);
  });

  it("ends the tries when the host refuses this installation or runs another release, with the reason", () => {
    expect(watchLinkAfterClose(initialWatchLink, hostLinkCodes.refused, "This device was disconnected.")).toEqual({
      failure: "This device was disconnected.",
      failures: 1,
      phase: "ended",
    });
    expect(watchLinkAfterClose(initialWatchLink, hostLinkCodes.otherRelease, "The host runs 0.3.2.").phase).toBe(
      "ended",
    );
  });
});
