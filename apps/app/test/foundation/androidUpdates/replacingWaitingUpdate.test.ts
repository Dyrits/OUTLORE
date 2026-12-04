import { describe, expect, it } from "vitest";
import { apk, hash, release, statusOf, withNewerPublished } from "../../fixtures/androidUpdates";

const refusal = (code: string, message: string) => Object.assign(new Error(message), { code });

describe("looking past an update that waits on the phone", () => {
  it("installs the newer release that replaced the downloaded one", async () => {
    const fakes = await withNewerPublished();
    await fakes.controller.check();
    expect(statusOf(fakes)).toMatchObject({ _tag: "Ready", version: "0.1.10-Prototype" });
    expect([...fakes.files]).toEqual([apk("0.1.10-Prototype")]);
    await fakes.controller.install();
    expect(fakes.calls).toEqual([`download ${apk("0.1.10-Prototype")}`, `install ${apk("0.1.10-Prototype")}`]);
  });

  it("keeps a downloaded update, without downloading it again, when nothing newer is listed", async () => {
    for (const listings of [[release("0.1.9-Prototype")], []]) {
      const fakes = await withNewerPublished();
      fakes.world.listings = listings;
      await fakes.controller.check();
      expect(statusOf(fakes)).toMatchObject({ _tag: "Ready", version: "0.1.9-Prototype" });
      expect(fakes.calls).toEqual([]);
    }
  });

  it("keeps it, saying why, when GitHub cannot be reached", async () => {
    const fakes = await withNewerPublished();
    fakes.fetchFn.mockRejectedValueOnce(new Error("offline"));
    await fakes.controller.check();
    expect(statusOf(fakes)).toMatchObject({
      _tag: "Ready",
      newerFailure: expect.stringContaining("offline"),
      version: "0.1.9-Prototype",
    });
  });

  it("forgets why at the next look that succeeds", async () => {
    const fakes = await withNewerPublished();
    fakes.fetchFn.mockRejectedValueOnce(new Error("offline"));
    await fakes.controller.check();
    await fakes.controller.check();
    expect(statusOf(fakes)).toMatchObject({ _tag: "Ready", newerFailure: null, version: "0.1.10-Prototype" });
  });

  it("keeps it when the newer release's checksums name other files, as a renamed release's do", async () => {
    const fakes = await withNewerPublished();
    fakes.world.sums = `${hash}  ${apk("0.1.10-Alpha")}\n`;
    await fakes.controller.check();
    expect(statusOf(fakes)).toMatchObject({
      _tag: "Ready",
      newerFailure: `The checksums of release 0.1.10-Prototype list no ${apk("0.1.10-Prototype")}.`,
      version: "0.1.9-Prototype",
    });
    await fakes.controller.install();
    expect(fakes.calls).toEqual([`discard ${apk("0.1.10-Prototype")}`, `install ${apk("0.1.9-Prototype")}`]);
  });

  it("keeps it on mobile data, saying the newer one downloads on Wi-Fi", async () => {
    const fakes = await withNewerPublished();
    fakes.network.isMetered = true;
    await fakes.controller.check();
    expect(statusOf(fakes)).toMatchObject({
      _tag: "Ready",
      newerNote: expect.stringContaining("0.1.10-Prototype"),
      version: "0.1.9-Prototype",
    });
    expect(fakes.calls).toEqual([]);
  });

  it("says the same when only Android's download finds the network metered", async () => {
    const fakes = await withNewerPublished();
    fakes.world.downloadFailure = refusal("ERR_METERED", "The network is metered.");
    await fakes.controller.check();
    expect(statusOf(fakes)).toMatchObject({
      _tag: "Ready",
      newerFailure: null,
      newerNote: "A newer release, 0.1.10-Prototype, downloads once the phone is on Wi-Fi.",
      version: "0.1.9-Prototype",
    });
  });

  it("keeps it, saying why, when the newer download fails before it is whole", async () => {
    const fakes = await withNewerPublished();
    fakes.world.downloadFailure = refusal("DOWNLOAD_FAILED", "The download stopped.");
    await fakes.controller.check();
    expect(statusOf(fakes)).toMatchObject({
      _tag: "Ready",
      newerFailure: "The download stopped.",
      version: "0.1.9-Prototype",
    });
    expect([...fakes.files]).toEqual([apk("0.1.9-Prototype")]);
  });

  it("shows the failure alone when the newer file arrives whole and fails its checksum", async () => {
    const fakes = await withNewerPublished();
    fakes.world.hash = "b".repeat(128);
    await fakes.controller.check();
    expect(statusOf(fakes)).toMatchObject({ _tag: "Failed", message: expect.stringContaining("does not match") });
    await expect(fakes.controller.install()).rejects.toThrow("no update ready");
  });

  it("starts no replacement under an install asked for during the look", async () => {
    const fakes = await withNewerPublished();
    const look = fakes.controller.check();
    await fakes.controller.install();
    await look;
    expect(fakes.calls).toEqual([`install ${apk("0.1.9-Prototype")}`]);
    expect(statusOf(fakes)).toMatchObject({ _tag: "Ready", version: "0.1.9-Prototype" });
  });
});

describe("replacing an update Android's confirmation was opened for", () => {
  it("keeps the file the confirmation points at while the newer one arrives", async () => {
    const fakes = await withNewerPublished();
    await fakes.controller.install();
    await fakes.controller.check();
    expect(statusOf(fakes)).toMatchObject({ _tag: "Ready", version: "0.1.10-Prototype" });
    expect([...fakes.files]).toEqual([apk("0.1.9-Prototype"), apk("0.1.10-Prototype")]);
  });

  it("keeps that update ready when the newer file fails its checksum", async () => {
    const fakes = await withNewerPublished();
    await fakes.controller.install();
    fakes.world.hash = "b".repeat(128);
    await fakes.controller.check();
    expect(statusOf(fakes)).toMatchObject({
      _tag: "Ready",
      newerFailure: expect.stringContaining("does not match"),
      version: "0.1.9-Prototype",
    });
    expect([...fakes.files]).toEqual([apk("0.1.9-Prototype")]);
  });
});
