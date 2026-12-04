import { EventEmitter } from "node:events";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { UpdateState } from "../../../app/src/foundation/updateState.ts";
import { checkIntervalMilliseconds, UpdateController } from "../../src/updates/controller.ts";
import { checkOnReturn } from "../../src/updates/returnChecks.ts";
import { type CheckResult, type ReadyUpdate, UpdateFailure, type Updater } from "../../src/updates/updater.ts";

const ready: CheckResult = {
  _tag: "Ready",
  update: { notes: "Breaking: reset", pageUrl: "https://example.test/r", version: "0.1.2-Prototype" },
};

/** A stand-in updater that answers from a script and counts what it was asked. */
const standIn = (answers: (() => Promise<CheckResult>)[]) => {
  const calls = { checks: 0, installs: 0 };
  /** What the updater could still install, as the test sets it. */
  const held: { update: ReadyUpdate | null } = { update: null };
  const updater: Updater = {
    async check(report) {
      calls.checks++;
      if (held.update === null) report(40, "0.1.2-Prototype");
      const answer = answers.shift();
      if (answer === undefined) throw new Error("No answer left.");
      const result = await answer();
      if (result._tag === "Ready") held.update = result.update;
      return result;
    },
    async install() {
      calls.installs++;
    },
    waiting: () => held.update,
  };
  return { calls, held, updater };
};

const controllerOf = (updater: Updater | null, options: { earlierFailure?: string; settings?: object } = {}) => {
  const folder = mkdtempSync(join(tmpdir(), "outlore-updates-"));
  const settingsFile = join(folder, "updates.json");
  if (options.settings !== undefined) writeFileSync(settingsFile, JSON.stringify(options.settings));
  const timers: { run: () => void; milliseconds: number; stopped: boolean }[] = [];
  const clock = { now: 1_000 };
  const controller = new UpdateController({
    currentVersion: "0.1.1-Prototype",
    earlierFailure: options.earlierFailure ?? null,
    now: () => clock.now,
    repeat: (run, milliseconds) => {
      const timer = { milliseconds, run, stopped: false };
      timers.push(timer);
      return () => {
        timer.stopped = true;
      };
    },
    settingsFile,
    unsupportedReason: updater === null ? "Updates apply to the installed app." : null,
    updater,
  });
  const seen: UpdateState[] = [];
  controller.subscribe((state) => seen.push(state));
  return { clock, controller, seen, settingsFile, timers };
};

describe("checking for updates", () => {
  it("checks at start and every six hours while the app is open", async () => {
    const { calls, updater } = standIn([async () => ({ _tag: "Nothing", note: null })]);
    const { controller, timers } = controllerOf(updater);
    controller.start();
    await controller.check();
    expect(calls.checks).toBe(1);
    expect(timers.map((timer) => timer.milliseconds)).toEqual([checkIntervalMilliseconds]);
    expect(checkIntervalMilliseconds).toBe(21_600_000);
  });

  it("goes through checking and downloading to ready, keeping the notes and the time of the check", async () => {
    const { updater } = standIn([async () => ready]);
    const { controller, seen } = controllerOf(updater);
    const state = await controller.check();
    expect(seen.map((entry) => entry.status._tag)).toEqual(["Checking", "Downloading", "Ready"]);
    expect(state.status).toEqual({ _tag: "Ready", ...(ready._tag === "Ready" ? ready.update : {}) });
    expect(state.lastCheckedAt).toBe(1_000);
  });

  it("says there is nothing newer, with the reason when a newer release was unusable", async () => {
    const { updater } = standIn([async () => ({ _tag: "Nothing", note: "Release 0.1.2 has no installer." })]);
    const { controller } = controllerOf(updater);
    expect((await controller.check()).status).toEqual({ _tag: "Idle", note: "Release 0.1.2 has no installer." });
  });

  it("shows a failure with its page and tries again at the next check", async () => {
    const { updater } = standIn([
      async () => {
        throw new UpdateFailure("The download did not match.", "https://example.test/r");
      },
      async () => ({ _tag: "Nothing", note: null }),
    ]);
    const { controller } = controllerOf(updater);
    expect((await controller.check()).status).toEqual({
      _tag: "Failed",
      message: "The download did not match.",
      pageUrl: "https://example.test/r",
    });
    expect((await controller.check()).status._tag).toBe("Idle");
  });

  it("runs one check at a time", async () => {
    const { calls, updater } = standIn([async () => ready]);
    const { controller } = controllerOf(updater);
    await Promise.all([controller.check(), controller.check()]);
    expect(calls.checks).toBe(1);
  });
});

describe("the switch", () => {
  it("checks on a forced request even while checking is off, as when a paired device updates the host", async () => {
    const { calls, updater } = standIn([async () => ready]);
    const { controller } = controllerOf(updater, { settings: { isEnabled: false } });
    expect((await controller.check({ isForced: true })).status._tag).toBe("Ready");
    expect(calls.checks).toBe(1);
    expect(controller.state().isEnabled).toBe(false);
  });

  it("asks no one while checking is off, at start or on demand", async () => {
    const { calls, updater } = standIn([]);
    const { controller, timers } = controllerOf(updater, { settings: { isEnabled: false } });
    controller.start();
    await controller.check();
    expect(calls.checks).toBe(0);
    expect(timers).toEqual([]);
    expect(controller.state().isEnabled).toBe(false);
  });

  it("is on when nothing was saved", () => {
    expect(controllerOf(standIn([]).updater).controller.state().isEnabled).toBe(true);
  });

  it("keeps the choice for the next start and stops the schedule when turned off", async () => {
    const { updater } = standIn([async () => ({ _tag: "Nothing", note: null })]);
    const { controller, settingsFile, timers } = controllerOf(updater);
    controller.start();
    await controller.check();
    await controller.setEnabled(false);
    expect(timers.every((timer) => timer.stopped)).toBe(true);
    expect(JSON.parse(readFileSync(settingsFile, "utf8"))).toMatchObject({ isEnabled: false });
  });

  it("checks at once when turned back on", async () => {
    const { calls, updater } = standIn([async () => ({ _tag: "Nothing", note: null })]);
    const { controller } = controllerOf(updater, { settings: { isEnabled: false } });
    await controller.setEnabled(true);
    expect(calls.checks).toBe(1);
  });
});

describe("installing", () => {
  it("installs only when an update is ready", async () => {
    const { calls, updater } = standIn([async () => ready]);
    const { controller } = controllerOf(updater);
    await expect(controller.install()).rejects.toThrow("no update ready");
    await controller.check();
    await controller.install();
    expect(calls.installs).toBe(1);
  });

  it("shows why an install failed and keeps running", async () => {
    const failing: Updater = {
      check: async () => ready,
      install: async () => {
        throw new UpdateFailure("The update could not be prepared.", "https://example.test/r");
      },
      waiting: () => null,
    };
    const { controller } = controllerOf(failing);
    await controller.check();
    await expect(controller.install()).rejects.toThrow("could not be prepared");
    expect(controller.state().status).toEqual({
      _tag: "Failed",
      message: "The update could not be prepared.",
      pageUrl: "https://example.test/r",
    });
  });
});

describe("when updating is unavailable", () => {
  it("reports why and never checks", async () => {
    const { controller, timers } = controllerOf(null);
    controller.start();
    expect((await controller.check()).status).toEqual({
      _tag: "Unsupported",
      reason: "Updates apply to the installed app.",
    });
    expect(timers).toEqual([]);
  });
});

describe("after a swap that failed", () => {
  it("shows the failure and waits for the owner instead of checking at start", () => {
    const { calls, updater } = standIn([]);
    const { controller } = controllerOf(updater, { earlierFailure: "The installed version was kept." });
    controller.start();
    expect(calls.checks).toBe(0);
    expect(controller.state().status).toMatchObject({ _tag: "Failed", message: "The installed version was kept." });
  });
});

const halfAnHour = 30 * 60 * 1000;

const newer: CheckResult = {
  _tag: "Ready",
  update: { notes: "Fixes", pageUrl: "https://example.test/s", version: "0.1.3-Prototype" },
};
const nothing = async (): Promise<CheckResult> => ({ _tag: "Nothing", note: null });

describe("returning to the app", () => {
  it("looks again when the owner focuses the window half an hour after the last look, and not before", async () => {
    const { calls, updater } = standIn([nothing, nothing]);
    const { clock, controller } = controllerOf(updater);
    const window = new EventEmitter();
    checkOnReturn(window, controller);
    controller.start();
    await controller.check();
    clock.now += halfAnHour - 1;
    window.emit("focus");
    expect(calls.checks).toBe(1);
    clock.now += 1;
    window.emit("focus");
    // The focus itself asks: nothing else here starts a look.
    expect(calls.checks).toBe(2);
    await controller.check();
    expect(calls.checks).toBe(2);
    expect(controller.state().lastCheckedAt).toBe(1_000 + halfAnHour);
  });

  it("asks no one on return while checking is off", () => {
    const { calls, updater } = standIn([]);
    const { clock, controller } = controllerOf(updater, { settings: { isEnabled: false } });
    controller.start();
    clock.now += halfAnHour;
    controller.checkIfDue();
    expect(calls.checks).toBe(0);
  });

  it("leaves the report of a failed swap in place for half an hour", () => {
    const { calls, updater } = standIn([nothing]);
    const { clock, controller } = controllerOf(updater, { earlierFailure: "The installed version was kept." });
    controller.start();
    controller.checkIfDue();
    expect(calls.checks).toBe(0);
    clock.now += halfAnHour;
    controller.checkIfDue();
    expect(calls.checks).toBe(1);
  });
});

describe("looking past an update that waits", () => {
  it("replaces it with a newer one at the next look", async () => {
    const { held, updater } = standIn([async () => ready]);
    const { controller, seen } = controllerOf(updater);
    await controller.check();
    seen.length = 0;
    updater.check = async (report) => {
      held.update = null;
      report(0, "0.1.3-Prototype");
      held.update = newer._tag === "Ready" ? newer.update : null;
      return newer;
    };
    const state = await controller.check();
    expect(seen.map((entry) => entry.status._tag)).toEqual(["Downloading", "Ready"]);
    expect(state.status).toMatchObject({ _tag: "Ready", version: "0.1.3-Prototype" });
  });

  it("stays ready while looking, and when there is nothing newer", async () => {
    const { calls, updater } = standIn([async () => ready, nothing]);
    const { controller, seen } = controllerOf(updater);
    await controller.check();
    seen.length = 0;
    const state = await controller.check();
    expect(calls.checks).toBe(2);
    expect(seen.map((entry) => entry.status._tag)).toEqual(["Ready"]);
    expect(state.status).toEqual({ _tag: "Ready", ...(ready._tag === "Ready" ? ready.update : {}) });
  });

  it("stays ready when the look fails, saying why, and forgets that at the next good look", async () => {
    const { updater } = standIn([
      async () => ready,
      async () => {
        throw new UpdateFailure("Could not reach github.com.");
      },
      nothing,
    ]);
    const { controller } = controllerOf(updater);
    await controller.check();
    expect((await controller.check()).status).toMatchObject({
      _tag: "Ready",
      newerFailure: "Could not reach github.com.",
      version: "0.1.2-Prototype",
    });
    expect((await controller.check()).status).not.toHaveProperty("newerFailure");
    await controller.install();
  });

  it("shows the failure alone when the updater lost the earlier download to the newer one", async () => {
    const { held, updater } = standIn([async () => ready]);
    const { controller } = controllerOf(updater);
    await controller.check();
    updater.check = async (report) => {
      held.update = null;
      report(0, "0.1.3-Prototype");
      throw new UpdateFailure("The download stopped.");
    };
    expect((await controller.check()).status).toEqual({
      _tag: "Failed",
      message: "The download stopped.",
      pageUrl: "https://example.test/r",
    });
    await expect(controller.install()).rejects.toThrow("no update ready");
  });

  it("answers a second asker when the look under way ends", async () => {
    const { calls, updater } = standIn([async () => ready, nothing]);
    const { controller } = controllerOf(updater);
    await controller.check();
    await Promise.all([controller.check(), controller.check()]);
    expect(calls.checks).toBe(2);
  });
});
