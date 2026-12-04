// What `bun run dev` (dev.ts) decides before and while it starts: its environment, its data folder, its port, and the folders it watches.
import { existsSync, readdirSync, realpathSync } from "node:fs";
import { connect, createServer } from "node:net";
import { join, resolve } from "node:path";
import { stripVTControlCharacters } from "node:util";
import { dataFolderRefusalOf, instanceOf } from "../src/instance.ts";

/** The development server's port. It is fixed: the window's local storage belongs to this address, so another port would start with the interface's settings blank. */
export const devPort = 8081;
/** The address the window loads in a development run. */
export const devUrl = `http://localhost:${devPort}`;

/** Where Electron keeps application data (`app.getPath("appData")`), worked out before Electron runs. */
export const appDataFolderOf = ({
  environment,
  home,
  platform,
}: {
  environment: NodeJS.ProcessEnv;
  home: string;
  platform: NodeJS.Platform;
}) => {
  if (platform === "darwin") return join(home, "Library", "Application Support");
  if (platform === "win32") return environment.APPDATA || join(home, "AppData", "Roaming");
  return environment.XDG_CONFIG_HOME || join(home, ".config");
};

/** The development app's own folder, with its database, kept between runs and shared by every checkout and branch. */
export const developmentFolderOf = (appData: string) =>
  instanceOf({ appData, dataDirectory: void 0, hasProfileSwitch: false, isPackaged: false }).profileFolder ?? appData;

/** What a running Outlore sets for its own service, and so for the terminals opened inside it. */
const outloreServiceVariables = [
  "OUTLORE_ACP_MCP_BRIDGE",
  "OUTLORE_RELEASE",
  "OUTLORE_TOKEN",
  "OUTLORE_VENDOR_DIR",
] as const;

/**
 * Inherited variables a development run never takes: `CI` turns Metro's reloads off; `NODE_ENV` and `BABEL_ENV` would build the interface for another mode; `ELECTRON_RUN_AS_NODE` starts Electron without an app; the rest belong to a surrounding Outlore or would point the window elsewhere.
 */
const removedVariables = [
  "BABEL_ENV",
  "CI",
  "ELECTRON_RUN_AS_NODE",
  "NODE_ENV",
  "OUTLORE_APP_URL",
  "OUTLORE_BUNDLED_WHISPER_CLI",
  ...outloreServiceVariables,
];

const realPathOf = (path: string) => {
  try {
    return realpathSync(path);
  } catch {
    return path;
  }
};

const isSameFolder = (first: string, second: string) =>
  realPathOf(resolve(first)).toLowerCase() === realPathOf(resolve(second)).toLowerCase();

/**
 * The environment of a development run, and what to tell the person about it.
 * A terminal inside the installed Outlore carries that app's data folder in `OUTLORE_DATA_DIR`: it is left out, so the run opens the development database. One inside Outlore Dev carries the development folder, which is the default anyway. Any other `OUTLORE_DATA_DIR` was chosen for this run and stays; typed by hand on the installed folder, it is refused.
 */
export const devEnvironmentOf = ({ appData, environment }: { appData: string; environment: NodeJS.ProcessEnv }) => {
  const result: NodeJS.ProcessEnv = { ...environment };
  const isInsideOutlore = outloreServiceVariables.some((name) => environment[name] !== undefined);
  for (const name of removedVariables) delete result[name];
  const given = environment.OUTLORE_DATA_DIR;
  let notice: string | null = null;
  let refusal: string | null = null;
  if (given !== undefined) {
    const installedRefusal = dataFolderRefusalOf({ appData, dataDirectory: given });
    if (given === "" || isSameFolder(given, developmentFolderOf(appData))) delete result.OUTLORE_DATA_DIR;
    else if (installedRefusal !== null && isInsideOutlore) {
      delete result.OUTLORE_DATA_DIR;
      notice = `Ignoring OUTLORE_DATA_DIR=${given}, inherited from the Outlore this terminal runs in: a development run never opens the installed app's data.`;
    } else refusal = installedRefusal;
  }
  return {
    dataFolder: result.OUTLORE_DATA_DIR ?? developmentFolderOf(appData),
    environment: result,
    notice,
    refusal,
  };
};

/** Expo's environment: no browser tab of its own, and no calls to Expo's servers. Without `CI`, Metro watches the sources. */
export const expoEnvironmentOf = (environment: NodeJS.ProcessEnv): NodeJS.ProcessEnv => ({
  ...environment,
  BROWSER: "none",
  EXPO_OFFLINE: "1",
});

/** Whether a line Expo printed says that its own server is now listening on the development port. */
export const isServerReadyLine = (line: string) => stripVTControlCharacters(line).trim() === `Waiting on ${devUrl}`;

const probeAnswer = (host: string, port: number) =>
  new Promise<boolean>((settle) => {
    const socket = connect({ host, port });
    const finish = (isAnswered: boolean) => {
      socket.destroy();
      settle(isAnswered);
    };
    socket.setTimeout(1000, () => finish(false));
    socket.once("connect", () => finish(true));
    socket.once("error", () => finish(false));
  });

const isHeldOn = (host: string, port: number) =>
  new Promise<boolean>((settle, fail) => {
    const server = createServer();
    server.once("error", (error: NodeJS.ErrnoException) => {
      if (error.code === "EADDRINUSE") settle(true);
      // A computer without IPv6 has nothing to hold on that address.
      else if (error.code === "EADDRNOTAVAIL" || error.code === "EAFNOSUPPORT") settle(false);
      else fail(error);
    });
    server.listen({ exclusive: true, host, port }, () => server.close(() => settle(false)));
  });

/** Whether anything already holds the port, on a loopback or a wildcard address. */
export const isPortTaken = async (port: number) => {
  for (const host of ["127.0.0.1", "::1"]) if (await probeAnswer(host, port)) return true;
  // One at a time: the wildcard addresses would collide with each other.
  for (const host of ["0.0.0.0", "127.0.0.1", "::", "::1"]) if (await isHeldOn(host, port)) return true;
  return false;
};

/** The source folders whose changes rebuild and relaunch Electron: the desktop app's, and every package's, so one the service starts importing is never left unwatched. */
export const readWatchedFolders = (root: string) =>
  [
    join(root, "apps", "desktop", "src"),
    ...readdirSync(join(root, "packages")).map((name) => join(root, "packages", name, "src")),
  ].filter((folder) => existsSync(folder));
