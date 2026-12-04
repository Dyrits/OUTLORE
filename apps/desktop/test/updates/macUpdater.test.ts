import { createHash } from "node:crypto";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, realpathSync } from "node:fs";
import { createServer, type Server } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { createMacUpdater } from "../../src/updates/macUpdater.ts";
import type { SwapPlan } from "../../src/updates/swap.ts";

const servers: Server[] = [];
afterEach(() => {
  for (const server of servers.splice(0)) server.close();
});

const disk = Buffer.from("a disk image".repeat(1000));
const hashOf = (content: Buffer) => createHash("sha512").update(content).digest("hex");

/** A local stand-in for GitHub's release list and the files of one release. */
const github = async (options: { sums?: string; tag?: string } = {}) => {
  const tag = options.tag ?? "0.1.2-Prototype";
  let base = "";
  const server = createServer((request, response) => {
    const send = (body: string | Buffer, type = "application/json") => {
      response.writeHead(200, { "content-length": Buffer.byteLength(body), "content-type": type });
      response.end(body);
    };
    if (request.url?.startsWith("/releases")) {
      send(
        JSON.stringify([
          {
            assets: [
              { browser_download_url: `${base}/file.dmg`, name: `Outlore-${tag}-mac-arm64.dmg`, size: disk.length },
              { browser_download_url: `${base}/sums`, name: "SHA512SUMS.txt", size: 100 },
            ],
            body: "<h2>Breaking</h2><p>Reset your data</p>",
            draft: false,
            html_url: `https://github.com/example/releases/tag/${tag}`,
            prerelease: true,
            tag_name: tag,
          },
        ]),
      );
    } else if (request.url === "/file.dmg") send(disk, "application/octet-stream");
    else if (request.url === "/sums")
      send(options.sums ?? `${hashOf(disk)}  Outlore-${tag}-mac-arm64.dmg\n`, "text/plain");
    else {
      response.writeHead(404);
      response.end();
    }
  });
  servers.push(server);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  base = `http://127.0.0.1:${typeof address === "object" && address !== null ? address.port : 0}`;
  return base;
};

const installation = () => {
  const root = realpathSync(mkdtempSync(join(tmpdir(), "outlore-mac-updater-")));
  mkdirSync(join(root, "Applications", "Outlore.app"), { recursive: true });
  return { bundle: join(root, "Applications", "Outlore.app"), folder: join(root, "updates"), root };
};

const updaterOf = async (options: { sums?: string; version?: string; tag?: string } = {}, place = installation()) => {
  const base = await github(options);
  const events: string[] = [];
  const plans: SwapPlan[] = [];
  const updater = createMacUpdater({
    appVersion: options.version ?? "0.1.1-Prototype",
    arch: "arm64",
    bundle: place.bundle,
    fetchFn: fetch,
    folder: place.folder,
    pid: 4242,
    quit: () => events.push("quit"),
    releasesUrl: `${base}/releases`,
    stage: async (image, destination) => {
      events.push(`stage ${image === join(place.folder, "Outlore-0.1.2-Prototype-mac-arm64.dmg")} ${destination}`);
    },
    swap: async (plan) => {
      events.push("swap");
      plans.push(plan);
    },
  });
  return { events, place, plans, updater };
};

describe("checking on a Mac", () => {
  it("downloads a newer release, checks its hash, and reports it ready with plain notes", async () => {
    const { place, updater } = await updaterOf();
    const percents: number[] = [];
    const result = await updater.check((percent) => percents.push(percent));
    expect(result).toEqual({
      _tag: "Ready",
      update: {
        notes: "Breaking\nReset your data",
        pageUrl: "https://github.com/example/releases/tag/0.1.2-Prototype",
        version: "0.1.2-Prototype",
      },
    });
    expect(readdirSync(place.folder)).toEqual(["Outlore-0.1.2-Prototype-mac-arm64.dmg"]);
    expect(percents.at(-1)).toBe(100);
  });

  it("finds nothing when the running version is the newest", async () => {
    const { updater } = await updaterOf({ version: "0.1.2-Prototype" });
    expect(await updater.check(() => void 0)).toEqual({ _tag: "Nothing", note: null });
  });

  it("discards a download whose hash differs from the release's checksums", async () => {
    const { place, updater } = await updaterOf({ sums: `${"0".repeat(128)}  Outlore-0.1.2-Prototype-mac-arm64.dmg\n` });
    await expect(updater.check(() => void 0)).rejects.toThrow("did not match its checksum");
    expect(readdirSync(place.folder)).toEqual([]);
  });

  it("refuses a release whose checksums do not list the installer", async () => {
    const { updater } = await updaterOf({ sums: `${hashOf(disk)}  Other.dmg\n` });
    await expect(updater.check(() => void 0)).rejects.toThrow("do not list");
  });

  it.runIf(process.getuid?.() !== 0)("says so when the folder holding the app cannot be written", async () => {
    const place = installation();
    chmodSync(join(place.root, "Applications"), 0o555);
    const { updater } = await updaterOf({}, place);
    await expect(updater.check(() => void 0)).rejects.toThrow("not writable");
    chmodSync(join(place.root, "Applications"), 0o755);
  });
});

describe("installing on a Mac", () => {
  it("copies the new app beside the installed one, starts the swap for this process, then quits", async () => {
    const { events, place, plans, updater } = await updaterOf();
    await updater.check(() => void 0);
    await updater.install();
    const parent = join(place.root, "Applications");
    expect(events).toEqual([`stage true ${join(parent, ".Outlore-update.app")}`, "swap", "quit"]);
    expect(plans[0]).toMatchObject({
      backup: join(parent, ".Outlore-previous.app"),
      bundle: place.bundle,
      pid: 4242,
      staged: join(parent, ".Outlore-update.app"),
    });
  });

  it("refuses to install before anything has been downloaded", async () => {
    const { events, updater } = await updaterOf();
    await expect(updater.install()).rejects.toThrow("no downloaded update");
    expect(events).toEqual([]);
  });

  it("does not quit when the new app cannot be prepared", async () => {
    const place = installation();
    const base = await github();
    const events: string[] = [];
    const updater = createMacUpdater({
      appVersion: "0.1.1-Prototype",
      arch: "arm64",
      bundle: place.bundle,
      fetchFn: fetch,
      folder: place.folder,
      pid: 1,
      quit: () => events.push("quit"),
      releasesUrl: `${base}/releases`,
      stage: async () => {
        throw new Error("codesign said no");
      },
      swap: async () => {
        events.push("swap");
      },
    });
    await updater.check(() => void 0);
    await expect(updater.install()).rejects.toThrow("could not be prepared: codesign said no");
    expect(events).toEqual([]);
    expect(existsSync(place.bundle)).toBe(true);
  });
});

/** A stand-in for GitHub whose releases the test changes between two looks, counting the disk images it sends. */
const changingGithub = async () => {
  const releases = [{ listed: "0.1.2-Prototype", tag: "0.1.2-Prototype" }];
  const sent: string[] = [];
  let base = "";
  const server = createServer((request, response) => {
    const send = (body: string | Buffer) => {
      response.writeHead(200, { "content-length": Buffer.byteLength(body) });
      response.end(body);
    };
    const [, kind, tag = ""] = request.url?.split("/") ?? [];
    const release = releases.find((entry) => entry.tag === tag);
    if (kind === "releases")
      send(
        JSON.stringify(
          releases.map((entry) => ({
            assets: [
              {
                browser_download_url: `${base}/file/${entry.tag}`,
                name: `Outlore-${entry.tag}-mac-arm64.dmg`,
                size: disk.length,
              },
              { browser_download_url: `${base}/sums/${entry.tag}`, name: "SHA512SUMS.txt", size: 100 },
            ],
            body: "",
            draft: false,
            html_url: `https://github.com/example/releases/tag/${entry.tag}`,
            prerelease: true,
            tag_name: entry.tag,
          })),
        ),
      );
    else if (kind === "file") {
      sent.push(tag);
      send(disk);
    } else if (release !== undefined) send(`${hashOf(disk)}  Outlore-${release.listed}-mac-arm64.dmg\n`);
    else {
      response.writeHead(404);
      response.end();
    }
  });
  servers.push(server);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  base = `http://127.0.0.1:${typeof address === "object" && address !== null ? address.port : 0}`;
  return { base, releases, sent };
};

const waitingUpdater = async () => {
  const github = await changingGithub();
  const place = installation();
  const staged: string[] = [];
  const stage = { failure: null as string | null };
  const updater = createMacUpdater({
    appVersion: "0.1.1-Prototype",
    arch: "arm64",
    bundle: place.bundle,
    fetchFn: fetch,
    folder: place.folder,
    pid: 4242,
    quit: () => {},
    releasesUrl: `${github.base}/releases`,
    stage: async (image) => {
      if (stage.failure !== null) throw new Error(stage.failure);
      staged.push(image);
    },
    swap: async () => {},
  });
  const reported: string[] = [];
  const check = () => updater.check((_percent, version) => reported.push(version));
  await check();
  reported.length = 0;
  return { check, github, place, reported, stage, staged, updater };
};

const imageOf = (version: string) => `Outlore-${version}-mac-arm64.dmg`;

describe("looking again on a Mac while an update waits", () => {
  it("answers the waiting update without downloading it again", async () => {
    const { check, github, reported } = await waitingUpdater();
    expect(await check()).toMatchObject({ _tag: "Ready", update: { version: "0.1.2-Prototype" } });
    expect(github.sent).toEqual(["0.1.2-Prototype"]);
    expect(reported).toEqual([]);
  });

  it("replaces the waiting update with a newer release and installs that one", async () => {
    const { check, github, place, staged, updater } = await waitingUpdater();
    github.releases.push({ listed: "0.1.3-Prototype", tag: "0.1.3-Prototype" });
    expect(await check()).toMatchObject({ _tag: "Ready", update: { version: "0.1.3-Prototype" } });
    expect(readdirSync(place.folder)).toEqual([imageOf("0.1.3-Prototype")]);
    await updater.install();
    expect(staged).toEqual([join(place.folder, imageOf("0.1.3-Prototype"))]);
  });

  it("keeps the waiting update when a newer release's checksums name other files", async () => {
    const { check, github, place, staged, updater } = await waitingUpdater();
    // The shape of the renamed 0.3.0 release: the tag and the files carry one name, the checksums another.
    github.releases.push({ listed: "0.1.3-Alpha", tag: "0.1.3-Experimental" });
    await expect(check()).rejects.toThrow("do not list Outlore-0.1.3-Experimental-mac-arm64.dmg");
    expect(updater.waiting()).toMatchObject({ version: "0.1.2-Prototype" });
    expect(readdirSync(place.folder)).toEqual([imageOf("0.1.2-Prototype")]);
    await updater.install();
    expect(staged).toEqual([join(place.folder, imageOf("0.1.2-Prototype"))]);
  });

  it("keeps the waiting update when GitHub no longer lists it or anything newer", async () => {
    const { check, github } = await waitingUpdater();
    github.releases.length = 0;
    expect(await check()).toMatchObject({ _tag: "Ready", update: { version: "0.1.2-Prototype" } });
  });

  it("downloads anew an image that could not be prepared", async () => {
    const { check, github, stage, updater } = await waitingUpdater();
    stage.failure = "The disk image is damaged.";
    await expect(updater.install()).rejects.toThrow("could not be prepared");
    expect(updater.waiting()).toBeNull();
    await check();
    expect(github.sent).toEqual(["0.1.2-Prototype", "0.1.2-Prototype"]);
  });
});
