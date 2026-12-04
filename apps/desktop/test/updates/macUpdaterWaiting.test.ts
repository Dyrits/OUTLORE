import { readdirSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { createMacUpdater } from "../../src/updates/macUpdater.ts";
import { closeServers, disk, hashOf, installation, serve } from "../fixtures/macUpdater.ts";

afterEach(closeServers);

/** A stand-in for GitHub whose releases the test changes between two looks, counting the disk images it sends. */
const standInGithub = async () => {
  const releases = [{ listed: "0.1.2-Prototype", tag: "0.1.2-Prototype" }];
  const sent: string[] = [];
  let base = "";
  base = await serve((request, response) => {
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
  return { base, releases, sent };
};

const waitingUpdater = async () => {
  const github = await standInGithub();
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

  it("installs the newer release that replaced the waiting one", async () => {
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
