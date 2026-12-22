import { describe, expect, it } from "vitest";
import type { UpdateState, UpdateStatus } from "../../src/foundation/updateState";
import {
  androidInstallWarningOf,
  canCheckNow,
  downloadSizeOf,
  installAllowanceText,
  lastCheckedTextOf,
  newerLookTextOf,
  restartWarningOf,
  statusTextOf,
} from "../../src/foundation/updateText";

const stateOf = (status: UpdateStatus, options: Partial<UpdateState> = {}): UpdateState => ({
  currentVersion: "0.1.1-Prototype",
  isEnabled: true,
  lastCheckedAt: null,
  status,
  ...options,
});

describe("saying when the last check ended", () => {
  const now = 10_000_000_000;
  it("says none happened yet", () => {
    expect(lastCheckedTextOf(null, now)).toBe("Not checked yet.");
  });

  it("names the coarsest unit that is not zero", () => {
    expect(lastCheckedTextOf(now - 30_000, now)).toBe("Last checked just now.");
    expect(lastCheckedTextOf(now - 60_000, now)).toBe("Last checked 1 minute ago.");
    expect(lastCheckedTextOf(now - 5 * 60_000, now)).toBe("Last checked 5 minutes ago.");
    expect(lastCheckedTextOf(now - 3 * 3_600_000, now)).toBe("Last checked 3 hours ago.");
    expect(lastCheckedTextOf(now - 49 * 3_600_000, now)).toBe("Last checked 2 days ago.");
  });
});

describe("saying where an update stands", () => {
  it("reports each status in a line", () => {
    expect(statusTextOf(stateOf({ _tag: "Idle", note: null }))).toBe("Outlore is up to date.");
    expect(statusTextOf(stateOf({ _tag: "Idle", note: "Release 0.1.2 has no installer." }))).toBe(
      "Release 0.1.2 has no installer.",
    );
    expect(statusTextOf(stateOf({ _tag: "Checking" }))).toBe("Looking for a newer release…");
    expect(statusTextOf(stateOf({ _tag: "Downloading", percent: 40, version: "0.1.2" }))).toBe(
      "Downloading 0.1.2: 40%.",
    );
    expect(
      statusTextOf(
        stateOf({ _tag: "Ready", newerFailure: null, newerNote: null, notes: "", pageUrl: "", version: "0.1.2" }),
      ),
    ).toBe("Outlore 0.1.2 is downloaded and ready to install.");
    expect(statusTextOf(stateOf({ _tag: "Failed", message: "Could not reach github.com.", pageUrl: null }))).toBe(
      "Could not reach github.com.",
    );
  });

  it("says that checking is off before anything else", () => {
    expect(statusTextOf(stateOf({ _tag: "Idle", note: null }, { isEnabled: false }))).toContain("is off");
  });

  it("keeps saying a downloaded update is ready after looking is switched off", () => {
    const ready = stateOf(
      { _tag: "Ready", newerFailure: null, newerNote: null, notes: "", pageUrl: "", version: "0.1.2" },
      { isEnabled: false },
    );
    expect(statusTextOf(ready)).toBe("Outlore 0.1.2 is downloaded and ready to install.");
  });

  const waiting = {
    _tag: "Ready",
    newerFailure: null,
    newerNote: null,
    notes: "",
    pageUrl: "",
    version: "0.1.2",
  } as const;

  it("says beside a waiting update why the look for a newer one failed", () => {
    expect(statusTextOf(stateOf({ ...waiting, newerFailure: "Could not reach github.com." }))).toBe(
      "Outlore 0.1.2 is downloaded and ready to install. The last look for a newer release failed: Could not reach github.com.",
    );
  });

  it("says beside a waiting update why a newer one is not downloaded yet", () => {
    expect(statusTextOf(stateOf({ ...waiting, newerNote: "A newer release waits." }))).toBe(
      "Outlore 0.1.2 is downloaded and ready to install. A newer release waits.",
    );
  });

  it("has nothing to say about a newer release when the last look had nothing", () => {
    expect(newerLookTextOf(waiting)).toBeNull();
  });

  it("gives the reason an installed-app-only feature is unavailable", () => {
    expect(statusTextOf(stateOf({ _tag: "Unsupported", reason: "Updates apply to the installed app." }))).toBe(
      "Updates apply to the installed app.",
    );
  });
});

describe("offering Check now", () => {
  it("is available when checking is on and nothing is under way, an update waiting included", () => {
    expect(
      canCheckNow(
        stateOf({ _tag: "Ready", newerFailure: null, newerNote: null, notes: "", pageUrl: "", version: "1" }),
      ),
    ).toBe(true);
    expect(canCheckNow(stateOf({ _tag: "Idle", note: null }))).toBe(true);
    expect(canCheckNow(stateOf({ _tag: "Failed", message: "x", pageUrl: null }))).toBe(true);
  });

  it("is not available while checking is off, working, or unsupported", () => {
    expect(canCheckNow(stateOf({ _tag: "Idle", note: null }, { isEnabled: false }))).toBe(false);
    expect(canCheckNow(stateOf({ _tag: "Checking" }))).toBe(false);
    expect(canCheckNow(stateOf({ _tag: "Downloading", percent: 1, version: "1" }))).toBe(false);
    expect(canCheckNow(stateOf({ _tag: "Unsupported", reason: "x" }))).toBe(false);
  });
});

describe("warning before a restart", () => {
  it("names the version and what a restart costs", () => {
    expect(restartWarningOf("0.1.2-Prototype", null)).toContain("0.1.2-Prototype");
    expect(restartWarningOf("0.1.2-Prototype", null)).toContain("Turns still running stop");
  });

  it("says how many turns stop, when the host has said how many run", () => {
    expect(restartWarningOf("0.1.2-Prototype", 0)).toContain("No turn is running now.");
    expect(restartWarningOf("0.1.2-Prototype", 1)).toContain("1 running turn stops when it quits.");
    expect(restartWarningOf("0.1.2-Prototype", 3)).toContain("3 running turns stop when it quits.");
  });
});

describe("the phone's updates", () => {
  const available = { _tag: "Available", notes: "", pageUrl: "", sizeBytes: 34_000_000, version: "0.1.9" } as const;

  it("says a release found on mobile data waits, with its size", () => {
    expect(statusTextOf(stateOf(available))).toBe(
      "Outlore 0.1.9 is available. You are on mobile data, so it is not downloaded yet (about 34 MB).",
    );
  });

  it("lets Check now run again over a release that waits for Wi-Fi", () => {
    expect(canCheckNow(stateOf(available))).toBe(true);
  });

  it("rounds a size to megabytes, and says so when it is unknown", () => {
    expect(downloadSizeOf(33_600_000)).toBe("about 34 MB");
    expect(downloadSizeOf(300_000)).toBe("under 1 MB");
    expect(downloadSizeOf(0)).toBe("of unknown size");
  });

  it("says what installing costs: Android closes the app and asks first, pairings stay", () => {
    const text = androidInstallWarningOf("0.1.9");
    expect(text).toContain("Android");
    expect(text).toContain("0.1.9");
    expect(text).toContain("paired");
  });

  it("explains the one-time allowance in plain words", () => {
    expect(installAllowanceText).toContain("Install unknown apps");
  });
});
