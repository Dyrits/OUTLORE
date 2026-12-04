import { releasesPageUrl } from "@outlore/contracts";
import { describe, expect, it } from "vitest";
import type { UpdateState, UpdateStatus } from "../../src/foundation/updateState";
import { type Dismissals, updateNoticeOf } from "../../src/updates/noticeRules";

const stateOf = (status: UpdateStatus, options: Partial<UpdateState> = {}): UpdateState => ({
  currentVersion: "0.3.0-Experimental",
  isEnabled: true,
  lastCheckedAt: 1_000,
  status,
  ...options,
});

const untouched: Dismissals = { failure: null, version: null };
const failed = { _tag: "Failed", message: "The checksums of release 0.3.1 list no file.", pageUrl: null } as const;
const ready = {
  _tag: "Ready",
  newerFailure: null,
  newerNote: null,
  notes: "",
  pageUrl: "https://example.test/r",
  version: "0.3.1-Experimental",
} as const;

const noticeOf = (
  state: UpdateState,
  options: { dismissed?: Dismissals; hasReleaseMismatch?: boolean; platform?: "android" | "desktop" } = {},
) =>
  updateNoticeOf({
    dismissed: options.dismissed ?? untouched,
    hasReleaseMismatch: options.hasReleaseMismatch ?? false,
    platform: options.platform ?? "android",
    state,
  });

describe("choosing what the top bar shows about updates", () => {
  it("shows a failed check or download on the phone, with a page to install from by hand", () => {
    expect(noticeOf(stateOf(failed)).failure).toMatchObject({ message: failed.message, pageUrl: releasesPageUrl });
    expect(noticeOf(stateOf({ ...failed, pageUrl: "https://example.test/r" })).failure?.pageUrl).toBe(
      "https://example.test/r",
    );
  });

  it("leaves a failure to the Updates section on the desktop", () => {
    expect(noticeOf(stateOf(failed), { platform: "desktop" })).toEqual({ failure: null, mismatch: null, offer: null });
  });

  it("hides a failure the owner closed until another look fails", () => {
    const state = stateOf(failed);
    const dismissed = { ...untouched, failure: noticeOf(state).failure?.key ?? null };
    expect(noticeOf(state, { dismissed }).failure).toBeNull();
    expect(noticeOf({ ...state, lastCheckedAt: 2_000 }, { dismissed }).failure).not.toBeNull();
  });

  it("marks a waiting update on the phone when the look for a newer one failed, even after Later", () => {
    const state = stateOf({ ...ready, newerFailure: "Could not reach api.github.com." });
    const later = { ...untouched, version: ready.version };
    const { offer } = noticeOf(state, { dismissed: later });
    expect(offer?.failureKey).not.toBeNull();
    expect(noticeOf(state, { dismissed: { ...later, failure: offer?.failureKey ?? null } }).offer).toBeNull();
    expect(noticeOf(state, { dismissed: later, platform: "desktop" }).offer).toBeNull();
  });

  it("offers a downloaded release until it is put off, and a newer one again", () => {
    const later = { ...untouched, version: ready.version };
    expect(noticeOf(stateOf(ready)).offer?.update).toEqual(ready);
    expect(noticeOf(stateOf(ready), { dismissed: later }).offer).toBeNull();
    expect(noticeOf(stateOf({ ...ready, version: "0.3.2-Experimental" }), { dismissed: later }).offer).not.toBeNull();
  });

  it("offers a release that waits for Wi-Fi only while checking is on", () => {
    const available = { ...ready, _tag: "Available", sizeBytes: 1 } as const;
    expect(noticeOf(stateOf(available)).offer).not.toBeNull();
    expect(noticeOf(stateOf(available, { isEnabled: false })).offer).toBeNull();
  });

  it("offers the phone its own update beside a host of another release, put off or not", () => {
    const later = { ...untouched, version: ready.version };
    expect(noticeOf(stateOf(ready), { dismissed: later, hasReleaseMismatch: true }).offer).not.toBeNull();
  });

  it("offers a desktop nothing beside a host of another release", () => {
    expect(noticeOf(stateOf(ready), { hasReleaseMismatch: true, platform: "desktop" }).offer).toBeNull();
  });

  it("writes the phone's failure out beside a host of another release, closed before or not", () => {
    const dismissed = { ...untouched, failure: noticeOf(stateOf(failed)).failure?.key ?? null };
    expect(noticeOf(stateOf(failed), { dismissed, hasReleaseMismatch: true })).toEqual({
      failure: null,
      mismatch: { message: failed.message, pageUrl: null },
      offer: null,
    });
  });
});
