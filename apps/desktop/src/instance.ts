import { realpathSync } from "node:fs";
import { isAbsolute, join, relative, resolve, sep } from "node:path";

/** What kind of instance this is: the installed app the owner works in, or a development or checking run. */
export type InstanceInput = {
  appData: string;
  /** An instance given its own data folder (`OUTLORE_DATA_DIR`) is a throwaway one: checks, verification. */
  dataDirectory: string | undefined;
  hasProfileSwitch: boolean;
  isPackaged: boolean;
};

/** The name an instance runs under, and where Electron keeps its own profile (cache, local storage, session). */
export type Instance = {
  name: string;
  /** Null keeps Electron's default folder for that name. */
  profileFolder: string | null;
};

/**
 * Only the installed app is "Outlore" and uses the default `Outlore` profile and data folder. Every other run (`bun run
 * dev`, a check, a packaged build under test) is "Outlore Dev" with a profile of its own, so none of them shares
 * localStorage, caches, or the single-instance lock with the owner's running app; one given a data folder keeps
 * its profile inside it. An explicit `--user-data-dir` wins.
 */
export const instanceOf = ({ appData, dataDirectory, hasProfileSwitch, isPackaged }: InstanceInput): Instance => {
  const isThrowaway = dataDirectory !== undefined && dataDirectory !== "";
  if (isPackaged && !isThrowaway) return { name: "Outlore", profileFolder: null };
  if (hasProfileSwitch) return { name: "Outlore Dev", profileFolder: null };
  return {
    name: "Outlore Dev",
    profileFolder: isThrowaway ? join(dataDirectory, "profile") : join(appData, "Outlore Dev"),
  };
};

/**
 * The folder the service will open: `OUTLORE_DATA_DIR`, else the instance's profile, else Electron's own user-data folder
 * (what `--user-data-dir` sets). Undefined for the installed app, which owns the default folder and is never refused it.
 */
export const serviceDataFolderOf = ({
  dataDirectory,
  instance,
  userData,
}: {
  dataDirectory: string | undefined;
  instance: Instance;
  userData: string;
}): string | undefined => {
  if (instance.name === "Outlore") return void 0;
  if (dataDirectory !== undefined && dataDirectory !== "") return dataDirectory;
  return instance.profileFolder ?? userData;
};

/** A path with its links resolved, or as written while nothing is there. */
const realPathOf = (path: string) => {
  try {
    return realpathSync(path);
  } catch {
    return path;
  }
};

const isInFolder = (folder: string, path: string) => {
  const inner = relative(folder, path);
  return inner !== ".." && !inner.startsWith(`..${sep}`) && !isAbsolute(inner);
};

/**
 * Why a data folder may not be used, or null. The installed app's folder is the owner's real store: a development or checking run that opens it migrates it past the installed release, which then cannot read it (2026-12-02, migrations 84 and 85).
 * Names compare without case, as on the default macOS and Windows volumes; refusing too much is harmless, refusing too little is not.
 */
export const dataFolderRefusalOf = ({ appData, dataDirectory }: Pick<InstanceInput, "appData" | "dataDirectory">) => {
  if (dataDirectory === undefined || dataDirectory === "") return null;
  const releaseFolder = resolve(appData, "Outlore");
  // Both folders count as written and with their links resolved: the installed folder may itself be a link to the store.
  const releaseFolders = [releaseFolder, realPathOf(releaseFolder), resolve(realPathOf(appData), "Outlore")];
  const dataFolders = [resolve(dataDirectory), realPathOf(resolve(dataDirectory))];
  const isInstalled = releaseFolders.some((release) =>
    dataFolders.some((folder) => isInFolder(release.toLowerCase(), folder.toLowerCase())),
  );
  if (!isInstalled) return null;
  return `${releaseFolder} holds the installed Outlore's data, and a run from source or under test would migrate it past the installed app. Copy the folder (cp -R) and point OUTLORE_DATA_DIR at the copy.`;
};
