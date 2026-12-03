import { mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { dataFolderRefusalOf, instanceOf, serviceDataFolderOf } from "../src/instance.ts";

const appData = "/Users/owner/Library/Application Support";

const folders: string[] = [];

afterEach(() => {
  for (const folder of folders.splice(0)) rmSync(folder, { force: true, recursive: true });
});

/** An application-data folder whose installed folder is a link to a store kept elsewhere, and a copy of that store. */
const linkedInstall = () => {
  const base = realpathSync(mkdtempSync(join(tmpdir(), "outlore-instance-")));
  folders.push(base);
  const linkedAppData = join(base, "appData");
  const store = join(base, "store");
  const copy = join(base, "copy");
  for (const folder of [linkedAppData, store, join(store, "profile"), copy]) mkdirSync(folder);
  // A junction needs no privilege on Windows, and the type is ignored elsewhere.
  symlinkSync(store, join(linkedAppData, "Outlore"), "junction");
  return { appData: linkedAppData, copy, store };
};

describe("instanceOf", () => {
  it("makes the installed app the one Outlore, on the default profile and data folder", () => {
    expect(instanceOf({ appData, dataDirectory: undefined, hasProfileSwitch: false, isPackaged: true })).toEqual({
      name: "Outlore",
      profileFolder: null,
    });
  });

  it("gives a development run its own Outlore Dev folder, apart from the installed app's", () => {
    expect(instanceOf({ appData, dataDirectory: undefined, hasProfileSwitch: false, isPackaged: false })).toEqual({
      name: "Outlore Dev",
      profileFolder: `${appData}/Outlore Dev`,
    });
  });

  it("keeps the profile of a throwaway instance inside its data folder, packaged or not", () => {
    for (const isPackaged of [false, true]) {
      expect(instanceOf({ appData, dataDirectory: "/tmp/check", hasProfileSwitch: false, isPackaged })).toEqual({
        name: "Outlore Dev",
        profileFolder: "/tmp/check/profile",
      });
    }
  });

  it("treats an empty data folder as none", () => {
    expect(instanceOf({ appData, dataDirectory: "", hasProfileSwitch: false, isPackaged: true }).name).toBe("Outlore");
  });

  it("leaves an explicit --user-data-dir alone", () => {
    expect(instanceOf({ appData, dataDirectory: "/tmp/check", hasProfileSwitch: true, isPackaged: false })).toEqual({
      name: "Outlore Dev",
      profileFolder: null,
    });
  });
});

describe("dataFolderRefusalOf", () => {
  const releaseFolder = `${appData}/Outlore`;

  it("refuses the installed app's data folder to a run that is not the installed app", () => {
    // The 2026-12-02 incident: `bun run dev` with OUTLORE_DATA_DIR on the release folder migrated it past the installed release.
    expect(dataFolderRefusalOf({ appData, dataDirectory: releaseFolder })).toContain(resolve(appData, "Outlore"));
  });

  it("recognises the folder written another way", () => {
    for (const dataDirectory of [`${releaseFolder}/`, `${appData}/outlore`, `${appData}/Outlore Dev/../Outlore`]) {
      expect(dataFolderRefusalOf({ appData, dataDirectory }), dataDirectory).not.toBeNull();
    }
  });

  it("refuses a folder inside the installed app's, such as its Electron profile", () => {
    for (const dataDirectory of [`${releaseFolder}/profile`, `${releaseFolder}/..hidden`]) {
      expect(dataFolderRefusalOf({ appData, dataDirectory }), dataDirectory).not.toBeNull();
    }
  });

  it("refuses the folder an installed folder that is a link leads to, and everything inside it", () => {
    const linked = linkedInstall();
    for (const dataDirectory of [
      join(linked.appData, "Outlore"),
      linked.store,
      join(linked.store, "profile"),
      join(linked.store, "new"),
    ]) {
      expect(dataFolderRefusalOf({ appData: linked.appData, dataDirectory }), dataDirectory).not.toBeNull();
    }
    expect(dataFolderRefusalOf({ appData: linked.appData, dataDirectory: linked.copy })).toBeNull();
  });

  it("lets a run with another data folder, or none, go on", () => {
    for (const dataDirectory of [undefined, "", "/tmp/check", `${appData}/Outlore Dev`, `${appData}/Outlore-copy`]) {
      expect(dataFolderRefusalOf({ appData, dataDirectory }), String(dataDirectory)).toBeNull();
    }
  });
});

describe("serviceDataFolderOf", () => {
  const development = { name: "Outlore Dev", profileFolder: `${appData}/Outlore Dev` };
  const userData = `${appData}/Outlore`;

  it("names the folder the service opens: OUTLORE_DATA_DIR first, then the profile, then Electron's own", () => {
    expect(serviceDataFolderOf({ dataDirectory: "/tmp/check", instance: development, userData })).toBe("/tmp/check");
    expect(serviceDataFolderOf({ dataDirectory: undefined, instance: development, userData })).toBe(
      `${appData}/Outlore Dev`,
    );
    expect(
      serviceDataFolderOf({ dataDirectory: "", instance: { ...development, profileFolder: null }, userData }),
    ).toBe(userData);
  });

  it("names the installed folder for a source run given --user-data-dir on it, which the guard then refuses", () => {
    // The 2026-12-02 gap: with no OUTLORE_DATA_DIR the guard saw nothing, yet the service opened the profile folder.
    const folder = serviceDataFolderOf({
      dataDirectory: undefined,
      instance: { ...development, profileFolder: null },
      userData,
    });
    expect(dataFolderRefusalOf({ appData, dataDirectory: folder })).toContain(resolve(appData, "Outlore"));
  });

  it("names nothing for the installed app, which owns its folder", () => {
    expect(
      serviceDataFolderOf({ dataDirectory: undefined, instance: { name: "Outlore", profileFolder: null }, userData }),
    ).toBeUndefined();
  });
});

describe("guarding a launch", () => {
  const installed = `${appData}/Outlore`;
  const switched = { name: "Outlore Dev", profileFolder: null };
  const refusalOf = (folder: string | undefined) =>
    folder === undefined ? null : dataFolderRefusalOf({ appData, dataDirectory: folder });

  it("refuses a source run whose profile is the installed folder, even with its data elsewhere", () => {
    // The gap left after CHG-0903: --user-data-dir on the installed folder with OUTLORE_DATA_DIR on a copy.
    const service = serviceDataFolderOf({ dataDirectory: "/tmp/check", instance: switched, userData: installed });
    const profile = serviceDataFolderOf({ dataDirectory: undefined, instance: switched, userData: installed });
    expect(refusalOf(service)).toBeNull();
    expect(refusalOf(profile)).not.toBeNull();
  });

  it("lets a development run with its own folders, and the installed app, go on", () => {
    const development = instanceOf({ appData, dataDirectory: undefined, hasProfileSwitch: false, isPackaged: false });
    const release = instanceOf({ appData, dataDirectory: undefined, hasProfileSwitch: false, isPackaged: true });
    for (const instance of [development, release]) {
      expect(refusalOf(serviceDataFolderOf({ dataDirectory: undefined, instance, userData: installed }))).toBeNull();
    }
  });
});
