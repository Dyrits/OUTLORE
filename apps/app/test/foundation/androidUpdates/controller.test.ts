import type { AppUpdateSettings } from "@outlore/contracts";
import { describe, expect, it, vi } from "vitest";
import {
  type AndroidInstaller,
  AndroidUpdateController,
  checkIntervalMilliseconds,
} from "../../../src/foundation/androidUpdates/controller";

const hash = "a".repeat(128);
const apk = (version: string) => `Outlore-${version}-android.apk`;

/** A release as GitHub's list gives it, with the APK and the checksums. */
const release = (tag: string, options: { isPrerelease?: boolean; hasApk?: boolean; sums?: string } = {}) => ({
  assets: [
    ...(options.hasApk === false
      ? []
      : [{ browser_download_url: `https://example.test/${tag}.apk`, name: apk(tag), size: 34_000_000 }]),
    { browser_download_url: `https://example.test/${tag}-sums`, name: "SHA512SUMS.txt", size: 400 },
  ],
  body: `Notes of ${tag}`,
  draft: false,
  html_url: `https://example.test/releases/${tag}`,
  prerelease: options.isPrerelease ?? true,
  tag_name: tag,
});

type Harness = ReturnType<typeof harness>;

const harness = (
  options: {
    canInstall?: boolean;
    downloadedHash?: string;
    installerFails?: string;
    isDevelopment?: boolean;
    isMetered?: boolean;
    isStoreInstall?: boolean;
    listings?: unknown;
    now?: number;
    settings?: AppUpdateSettings;
    sums?: string;
    version?: string;
  } = {},
) => {
  const requests: { headers: HeadersInit | undefined; url: string }[] = [];
  /** What GitHub and Android answer, which a test changes between two looks. */
  const world = {
    downloadFailure: null as Error | null,
    hash: options.downloadedHash ?? hash,
    listings: options.listings ?? [release("0.1.9-Prototype")],
    now: options.now ?? 1_000,
    sums: options.sums ?? `${hash}  ${apk("0.1.9-Prototype")}\n`,
  };
  const fetchFn = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    requests.push({ headers: init?.headers, url });
    if (url.endsWith("-sums")) return new Response(world.sums);
    return new Response(JSON.stringify(world.listings));
  });
  const saved = { current: options.settings ?? { isEnabled: true, lastCheckedAt: null } };
  const calls: string[] = [];
  const network = { isMetered: options.isMetered ?? false };
  const installer: AndroidInstaller = {
    allowInstalling: async () => void calls.push("allowInstalling"),
    canInstallPackages: () => options.canInstall ?? true,
    discard: async (fileName) => void calls.push(`discard ${fileName}`),
    download: async (request, onProgress) => {
      calls.push(`download ${request.fileName}`);
      if (world.downloadFailure !== null) throw world.downloadFailure;
      onProgress(50);
      return world.hash;
    },
    install: async (fileName) => {
      calls.push(`install ${fileName}`);
      if (options.installerFails !== undefined) throw new Error(options.installerFails);
    },
    isNetworkMetered: () => network.isMetered,
    isStoreInstall: () => options.isStoreInstall ?? false,
  };
  const repeats: { run: () => void; milliseconds: number }[] = [];
  const controller = new AndroidUpdateController({
    currentVersion: options.version ?? "0.1.8-Prototype",
    fetch: fetchFn,
    installer,
    isDevelopment: options.isDevelopment ?? false,
    now: () => world.now,
    releasesUrl: "https://example.test/releases",
    repeat: (run, milliseconds) => {
      repeats.push({ milliseconds, run });
      return () => void repeats.pop();
    },
    settings: {
      read: () => saved.current,
      write: (next) => {
        saved.current = next;
      },
    },
  });
  return { calls, controller, fetchFn, network, repeats, requests, saved, world };
};

const statusOf = ({ controller }: Harness) => controller.state().status;

describe("the phone's app updates", () => {
  it("does not update a development build or a store install", () => {
    expect(statusOf(harness({ isDevelopment: true }))).toMatchObject({ _tag: "Unsupported" });
    expect(statusOf(harness({ isStoreInstall: true }))).toMatchObject({
      _tag: "Unsupported",
      reason: expect.stringContaining("store"),
    });
  });

  it("finds a newer release, downloads its APK on Wi-Fi, and checks it against the release's checksums", async () => {
    const fakes = harness();
    await fakes.controller.check();
    expect(fakes.calls).toEqual([`download ${apk("0.1.9-Prototype")}`]);
    expect(statusOf(fakes)).toEqual({
      _tag: "Ready",
      notes: "Notes of 0.1.9-Prototype",
      pageUrl: "https://example.test/releases/0.1.9-Prototype",
      version: "0.1.9-Prototype",
    });
    expect(fakes.controller.state().lastCheckedAt).toBe(1_000);
    expect(fakes.saved.current.lastCheckedAt).toBe(1_000);
  });

  it("asks GitHub with the app's name and version and nothing about the owner", async () => {
    const fakes = harness();
    await fakes.controller.check();
    expect(fakes.requests[0]).toEqual({
      headers: { Accept: "application/vnd.github+json", "User-Agent": "Outlore/0.1.8-Prototype" },
      url: "https://example.test/releases",
    });
    expect(fakes.requests[1]?.headers).toEqual({ "User-Agent": "Outlore/0.1.8-Prototype" });
  });

  it("offers a release on mobile data without downloading it, until the owner chooses", async () => {
    const fakes = harness({ isMetered: true });
    await fakes.controller.check();
    expect(fakes.calls).toEqual([]);
    expect(fakes.requests).toHaveLength(1);
    expect(statusOf(fakes)).toMatchObject({ _tag: "Available", sizeBytes: 34_000_000, version: "0.1.9-Prototype" });
    await fakes.controller.download();
    expect(fakes.calls).toEqual([`download ${apk("0.1.9-Prototype")}`]);
    expect(statusOf(fakes)).toMatchObject({ _tag: "Ready" });
  });

  it("downloads an offered release by itself at the next check once the phone is on Wi-Fi", async () => {
    const fakes = harness({ isMetered: true });
    await fakes.controller.check();
    expect(statusOf(fakes)).toMatchObject({ _tag: "Available" });
    fakes.network.isMetered = false;
    await fakes.controller.check();
    expect(statusOf(fakes)).toMatchObject({ _tag: "Ready" });
  });

  it("deletes a download whose hash differs and reports it with the release page", async () => {
    const fakes = harness({ downloadedHash: "b".repeat(128) });
    await fakes.controller.check();
    expect(fakes.calls).toContain(`discard ${apk("0.1.9-Prototype")}`);
    expect(statusOf(fakes)).toMatchObject({
      _tag: "Failed",
      message: expect.stringContaining("does not match"),
      pageUrl: "https://example.test/releases/0.1.9-Prototype",
    });
  });

  it("skips a release without the APK, or without the APK's checksum, with the reason", async () => {
    const noApk = harness({ listings: [release("0.1.9-Prototype", { hasApk: false })] });
    await noApk.controller.check();
    expect(statusOf(noApk)).toEqual({
      _tag: "Idle",
      note: `Release 0.1.9-Prototype has no ${apk("0.1.9-Prototype")}.`,
    });
    const noSum = harness({ sums: `${hash}  something-else\n` });
    await noSum.controller.check();
    expect(statusOf(noSum)).toMatchObject({ _tag: "Failed", message: expect.stringContaining("checksum") });
  });

  it("follows the build's channel: a stable build ignores prereleases", async () => {
    const stable = harness({ listings: [release("0.2.0-Prototype")], version: "0.1.0" });
    await stable.controller.check();
    expect(statusOf(stable)).toEqual({ _tag: "Idle", note: null });
    const prerelease = harness({
      listings: [release("0.2.0", { isPrerelease: false })],
      sums: `${hash}  ${apk("0.2.0")}\n`,
      version: "0.1.8-Prototype",
    });
    await prerelease.controller.check();
    expect(statusOf(prerelease)).toMatchObject({ _tag: "Ready", version: "0.2.0" });
  });

  it("is up to date when nothing is newer, and never offers the running version to itself", async () => {
    const fakes = harness({ listings: [release("0.1.8-Prototype"), release("0.1.7-Prototype")] });
    await fakes.controller.check();
    expect(statusOf(fakes)).toEqual({ _tag: "Idle", note: null });
    expect(fakes.calls).toEqual([]);
  });

  it("shows a failed request with its reason and leaves the next check to try again", async () => {
    const fakes = harness();
    fakes.fetchFn.mockRejectedValueOnce(new Error("offline"));
    await fakes.controller.check();
    expect(statusOf(fakes)).toMatchObject({ _tag: "Failed", message: expect.stringContaining("offline") });
    await fakes.controller.check();
    expect(statusOf(fakes)).toMatchObject({ _tag: "Ready" });
  });

  it("makes no request while the switch is off, and checks at once when it is turned on", async () => {
    const fakes = harness({ settings: { isEnabled: false, lastCheckedAt: null } });
    fakes.controller.start();
    await fakes.controller.check();
    expect(fakes.fetchFn).not.toHaveBeenCalled();
    expect(fakes.repeats).toEqual([]);
    await fakes.controller.setEnabled(true);
    expect(fakes.fetchFn).toHaveBeenCalled();
    expect(fakes.saved.current.isEnabled).toBe(true);
    expect(fakes.repeats[0]?.milliseconds).toBe(checkIntervalMilliseconds);
  });

  it("checks at start and then on a schedule, and stops the schedule when the switch goes off", async () => {
    const fakes = harness();
    fakes.controller.start();
    await fakes.controller.check();
    expect(fakes.fetchFn).toHaveBeenCalled();
    expect(fakes.repeats).toHaveLength(1);
    await fakes.controller.setEnabled(false);
    expect(fakes.repeats).toHaveLength(0);
    expect(fakes.saved.current.isEnabled).toBe(false);
  });

  it("keeps a downloaded update ready while the switch is off and never checks again over it", async () => {
    const fakes = harness();
    await fakes.controller.check();
    fakes.fetchFn.mockClear();
    await fakes.controller.setEnabled(false);
    await fakes.controller.check();
    expect(fakes.fetchFn).not.toHaveBeenCalled();
    expect(statusOf(fakes)).toMatchObject({ _tag: "Ready" });
  });

  it("stops before requesting checksums if checking is disabled while the release list is loading", async () => {
    const fakes = harness();
    const check = fakes.controller.check();
    await fakes.controller.setEnabled(false);
    await check;
    expect(fakes.requests).toHaveLength(1);
    expect(fakes.calls).toEqual([]);
    await expect(fakes.controller.download()).rejects.toThrow("nothing to download");
  });

  it("installs only a ready update, and only once Android allows this app to install", async () => {
    const early = harness();
    await expect(early.controller.install()).rejects.toThrow("no update ready");
    const refused = harness({ canInstall: false });
    await refused.controller.check();
    expect(await refused.controller.canInstall()).toBe(false);
    await expect(refused.controller.install()).rejects.toThrow("allow");
    await refused.controller.allowInstalling();
    expect(refused.calls).toContain("allowInstalling");
    expect(refused.calls).not.toContain(`install ${apk("0.1.9-Prototype")}`);
    expect(statusOf(refused)).toMatchObject({ _tag: "Ready" });
    const ready = harness();
    await ready.controller.check();
    await ready.controller.install();
    expect(ready.calls).toContain(`install ${apk("0.1.9-Prototype")}`);
  });

  it("shows why Android refused an install, with the release page, and keeps the version running", async () => {
    const fakes = harness({ installerFails: "It is signed with another key than the installed app." });
    await fakes.controller.check();
    await expect(fakes.controller.install()).rejects.toThrow("another key");
    expect(statusOf(fakes)).toMatchObject({
      _tag: "Failed",
      message: "It is signed with another key than the installed app.",
      pageUrl: "https://example.test/releases/0.1.9-Prototype",
    });
  });

  it("refuses to download when nothing was offered", async () => {
    const fakes = harness();
    await expect(fakes.controller.download()).rejects.toThrow("nothing to download");
  });
});

const halfAnHour = 30 * 60 * 1000;

/** A phone with 0.1.9 downloaded and waiting, and 0.1.10 published since. */
const withNewerPublished = async (options: Parameters<typeof harness>[0] = {}) => {
  const fakes = harness(options);
  await fakes.controller.check();
  fakes.calls.length = 0;
  fakes.world.listings = [release("0.1.10-Prototype"), release("0.1.9-Prototype")];
  fakes.world.sums = `${hash}  ${apk("0.1.10-Prototype")}\n`;
  return fakes;
};

describe("the phone's app looking again", () => {
  it("looks on return to the app half an hour after the last look, and not before", async () => {
    const fakes = harness({ listings: [] });
    await fakes.controller.check();
    fakes.world.now += halfAnHour - 1;
    fakes.controller.checkIfDue();
    expect(fakes.requests).toHaveLength(1);
    fakes.world.now += 1;
    fakes.controller.checkIfDue();
    // The return itself asks: nothing else here starts a look.
    expect(fakes.requests).toHaveLength(2);
  });

  it("replaces a downloaded update with a newer release and installs that one", async () => {
    const fakes = await withNewerPublished();
    await fakes.controller.check();
    expect(statusOf(fakes)).toMatchObject({ _tag: "Ready", version: "0.1.10-Prototype" });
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
    await fakes.controller.check();
    expect(statusOf(fakes)).toMatchObject({ _tag: "Ready", version: "0.1.10-Prototype" });
    expect(statusOf(fakes)).not.toHaveProperty("newerFailure");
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

  it("keeps it when Android refuses the newer download before touching the earlier one", async () => {
    const fakes = await withNewerPublished();
    fakes.world.downloadFailure = Object.assign(new Error("Connect to a network."), { code: "OFFLINE" });
    await fakes.controller.check();
    expect(statusOf(fakes)).toMatchObject({ _tag: "Ready", version: "0.1.9-Prototype" });
  });

  it("shows the failure alone once the newer download has replaced the earlier file and failed", async () => {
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
