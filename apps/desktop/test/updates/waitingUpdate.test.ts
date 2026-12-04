import { describe, expect, it } from "vitest";
import { UpdateFailure } from "../../src/updates/updater.ts";
import { controllerOf, newer, nothingNewer, ready, standInUpdater } from "../fixtures/updateController.ts";

const unreachable = async (): Promise<never> => {
  throw new UpdateFailure("Could not reach github.com.");
};

describe("looking past an update that waits", () => {
  it("replaces it with a newer one at the next look", async () => {
    const { held, updater } = standInUpdater([async () => ready]);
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

  it("stays ready while it looks and finds nothing newer", async () => {
    const { calls, updater } = standInUpdater([async () => ready, nothingNewer]);
    const { controller, seen } = controllerOf(updater);
    await controller.check();
    seen.length = 0;
    const state = await controller.check();
    expect(calls.checks).toBe(2);
    expect(seen.map((entry) => entry.status._tag)).toEqual(["Ready"]);
    expect(state.status).toEqual({
      _tag: "Ready",
      newerFailure: null,
      newerNote: null,
      ...(ready._tag === "Ready" ? ready.update : {}),
    });
  });

  it("stays ready, saying why, when the look fails", async () => {
    const { updater } = standInUpdater([async () => ready, unreachable]);
    const { controller } = controllerOf(updater);
    await controller.check();
    expect((await controller.check()).status).toMatchObject({
      _tag: "Ready",
      newerFailure: "Could not reach github.com.",
      version: "0.1.2-Prototype",
    });
    await controller.install();
  });

  it("forgets why at the next look that succeeds", async () => {
    const { updater } = standInUpdater([async () => ready, unreachable, nothingNewer]);
    const { controller } = controllerOf(updater);
    await controller.check();
    await controller.check();
    expect((await controller.check()).status).toMatchObject({ _tag: "Ready", newerFailure: null });
  });

  it("shows the failure alone when the updater lost the earlier download to the newer one", async () => {
    const { held, updater } = standInUpdater([async () => ready]);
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
    const { calls, updater } = standInUpdater([async () => ready, nothingNewer]);
    const { controller } = controllerOf(updater);
    await controller.check();
    await Promise.all([controller.check(), controller.check()]);
    expect(calls.checks).toBe(2);
  });
});
