import { EventEmitter } from "node:events";
import { describe, expect, it } from "vitest";
import { returnCheckMilliseconds } from "../../../../packages/contracts/src/appUpdateSettings.ts";
import { checkOnReturn } from "../../src/updates/returnChecks.ts";
import { controllerOf, nothingNewer, standInUpdater } from "../fixtures/updateController.ts";

/** An app that has looked once, with a window whose focus the test sends. */
const afterOneLook = async () => {
  const { calls, updater } = standInUpdater([nothingNewer, nothingNewer]);
  const { clock, controller } = controllerOf(updater);
  const window = new EventEmitter();
  checkOnReturn(window, controller);
  controller.start();
  await controller.check();
  return { calls, clock, controller, window };
};

describe("returning to the app", () => {
  it("looks again when the owner focuses the window half an hour after the last look", async () => {
    const { calls, clock, controller, window } = await afterOneLook();
    clock.now += returnCheckMilliseconds;
    window.emit("focus");
    // The focus itself asks: nothing else here starts a look.
    expect(calls.checks).toBe(2);
    await controller.check();
    expect(calls.checks).toBe(2);
    expect(controller.state().lastCheckedAt).toBe(1_000 + returnCheckMilliseconds);
  });

  it("asks nothing on a focus sooner than that", async () => {
    const { calls, clock, window } = await afterOneLook();
    clock.now += returnCheckMilliseconds - 1;
    window.emit("focus");
    expect(calls.checks).toBe(1);
  });

  it("asks no one on return while checking is off", () => {
    const { calls, updater } = standInUpdater([]);
    const { clock, controller } = controllerOf(updater, { settings: { isEnabled: false } });
    controller.start();
    clock.now += returnCheckMilliseconds;
    controller.checkIfDue();
    expect(calls.checks).toBe(0);
  });

  it("leaves the report of a failed swap in place for half an hour", () => {
    const { calls, updater } = standInUpdater([nothingNewer]);
    const { clock, controller } = controllerOf(updater, { earlierFailure: "The installed version was kept." });
    controller.start();
    controller.checkIfDue();
    expect(calls.checks).toBe(0);
    clock.now += returnCheckMilliseconds;
    controller.checkIfDue();
    expect(calls.checks).toBe(1);
  });
});
