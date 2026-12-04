import type { AppUpdateSettings } from "@outlore/contracts";
import { vi } from "vitest";
import { type AndroidInstaller, AndroidUpdateController } from "../../src/foundation/androidUpdates/controller";

/** The checksum the stand-in release lists for its APK. */
export const hash = "a".repeat(128);
/** The APK's name in a release. */
export const apk = (version: string) => `Outlore-${version}-android.apk`;

/** A release as GitHub's list gives it, with the APK and the checksums. */
export const release = (tag: string, options: { isPrerelease?: boolean; hasApk?: boolean; sums?: string } = {}) => ({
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

/** The controller over a stand-in GitHub and a stand-in phone, with what was asked of both. */
export const harness = (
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
  /** The downloaded files, kept and deleted as OutloreInstallerModule.kt does. */
  const files = new Set<string>();
  const network = { isMetered: options.isMetered ?? false };
  const installer: AndroidInstaller = {
    allowInstalling: async () => void calls.push("allowInstalling"),
    canInstallPackages: () => options.canInstall ?? true,
    discard: async (fileName) => {
      calls.push(`discard ${fileName}`);
      files.delete(fileName);
    },
    download: async (request, onProgress) => {
      calls.push(`download ${request.fileName}`);
      if (world.downloadFailure !== null) throw world.downloadFailure;
      onProgress(50);
      // Only a download that arrived whole deletes the others, and never the one it is told to keep.
      for (const other of files) if (other !== request.keptFileName) files.delete(other);
      files.add(request.fileName);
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
  return { calls, controller, fetchFn, files, network, repeats, requests, saved, world };
};

/** Where the stand-in phone's update stands. */
export const statusOf = ({ controller }: Harness) => controller.state().status;

/** A phone with 0.1.9 downloaded and waiting, and 0.1.10 published since. */
export const withNewerPublished = async (options: Parameters<typeof harness>[0] = {}) => {
  const fakes = harness(options);
  await fakes.controller.check();
  fakes.calls.length = 0;
  fakes.world.listings = [release("0.1.10-Prototype"), release("0.1.9-Prototype")];
  fakes.world.sums = `${hash}  ${apk("0.1.10-Prototype")}\n`;
  return fakes;
};
