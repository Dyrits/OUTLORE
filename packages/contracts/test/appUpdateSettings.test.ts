import { describe, expect, it } from "vitest";
import {
  appUpdateSettingsOf,
  canLookPast,
  defaultAppUpdateSettings,
  isReturnCheckDue,
  returnCheckMilliseconds,
} from "../src/index.ts";

describe("reading saved update settings", () => {
  it("keeps what was saved", () => {
    expect(appUpdateSettingsOf({ isEnabled: false, lastCheckedAt: 1234 })).toEqual({
      isEnabled: false,
      lastCheckedAt: 1234,
    });
  });

  it("falls back to the defaults for anything that is not an object", () => {
    for (const saved of [null, undefined, "text", 7, ["isEnabled"]]) {
      expect(appUpdateSettingsOf(saved)).toEqual(defaultAppUpdateSettings);
    }
  });

  it("falls back field by field, so checking stays on when the switch was never saved", () => {
    expect(appUpdateSettingsOf({ lastCheckedAt: 99 })).toEqual({ isEnabled: true, lastCheckedAt: 99 });
    expect(appUpdateSettingsOf({ isEnabled: "no", lastCheckedAt: "yesterday" })).toEqual(defaultAppUpdateSettings);
  });
});

describe("looking again on return", () => {
  it("is due half an hour after the last look", () => {
    expect(returnCheckMilliseconds).toBe(30 * 60 * 1000);
    expect(isReturnCheckDue(5_000, 5_000 + returnCheckMilliseconds - 1)).toBe(false);
    expect(isReturnCheckDue(5_000, 5_000 + returnCheckMilliseconds)).toBe(true);
  });

  it("is due when nothing was looked for", () => {
    expect(isReturnCheckDue(null, 0)).toBe(true);
  });

  it("is due when the clock went back", () => {
    expect(isReturnCheckDue(5_000, 4_000)).toBe(true);
  });
});

describe("starting a look from where an update stands", () => {
  it("allows it while nothing is under way, a download that waits included", () => {
    for (const _tag of ["Idle", "Failed", "Available", "Ready"] as const)
      expect(canLookPast({ _tag }), _tag).toBe(true);
  });

  it("refuses it while looking or downloading, and where the app cannot update", () => {
    for (const _tag of ["Checking", "Downloading", "Unsupported"] as const)
      expect(canLookPast({ _tag }), _tag).toBe(false);
  });
});
