import { readdirSync } from "node:fs";
import { createServer, type Server } from "node:net";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import {
  appDataFolderOf,
  devEnvironmentOf,
  developmentFolderOf,
  expoEnvironmentOf,
  isPortTaken,
  isServerReadyLine,
  readWatchedFolders,
} from "../scripts/devSetup.ts";

const appData = "/Users/owner/Library/Application Support";
const installed = join(appData, "Outlore");
const development = join(appData, "Outlore Dev");
/** What the installed app's own terminal carries, as its service was started. */
const installedTerminal = {
  OUTLORE_ACP_MCP_BRIDGE: "/Applications/Outlore.app/Contents/Resources/acpMcpBridge.mjs",
  OUTLORE_BUNDLED_WHISPER_CLI: "/Applications/Outlore.app/Contents/Resources/whisper/whisper-cli",
  OUTLORE_DATA_DIR: installed,
  OUTLORE_RELEASE: "0.3.0-Experimental",
  OUTLORE_TOKEN: "the-installed-token",
  OUTLORE_VENDOR_DIR: "/Applications/Outlore.app/Contents/Resources/vendor",
};

describe("devEnvironmentOf", () => {
  it("uses the development folder when nothing chose another", () => {
    const result = devEnvironmentOf({ appData, environment: { PATH: "/usr/bin" } });
    expect(result).toEqual({
      dataFolder: development,
      environment: { PATH: "/usr/bin" },
      notice: null,
      refusal: null,
    });
    expect(developmentFolderOf(appData)).toBe(development);
  });

  it("leaves out what turns reloads off or keeps Electron from starting", () => {
    const { environment } = devEnvironmentOf({
      appData,
      environment: { BABEL_ENV: "production", CI: "1", ELECTRON_RUN_AS_NODE: "1", NODE_ENV: "production" },
    });
    expect(environment).toEqual({});
  });

  it("opens the development folder from a terminal inside the installed app, and says why", () => {
    const result = devEnvironmentOf({
      appData,
      environment: { ...installedTerminal, OUTLORE_HARNESS: "fake", PATH: "/usr/bin" },
    });
    expect(result.environment).toEqual({ OUTLORE_HARNESS: "fake", PATH: "/usr/bin" });
    expect(result.dataFolder).toBe(development);
    expect(result.notice).toContain(installed);
    expect(result.refusal).toBeNull();
  });

  it("does the same for a paired device's shell, which carries no token", () => {
    const { OUTLORE_TOKEN: _token, ...environment } = installedTerminal;
    const result = devEnvironmentOf({ appData, environment });
    expect(result.dataFolder).toBe(development);
    expect(result.refusal).toBeNull();
  });

  it("refuses the installed folder when it was typed by hand", () => {
    for (const folder of [installed, join(installed, "copy"), installed.toUpperCase()]) {
      const result = devEnvironmentOf({ appData, environment: { OUTLORE_DATA_DIR: folder } });
      expect(result.refusal).toContain("holds the installed Outlore's data");
    }
  });

  it("keeps the usual profile when the development folder arrives from Outlore Dev's own terminal", () => {
    const result = devEnvironmentOf({
      appData,
      environment: { ...installedTerminal, OUTLORE_DATA_DIR: development },
    });
    expect(result.environment.OUTLORE_DATA_DIR).toBeUndefined();
    expect(result.dataFolder).toBe(development);
    expect(result.notice).toBeNull();
  });

  it("keeps a folder chosen for the run, inside Outlore or not", () => {
    for (const inherited of [{}, installedTerminal]) {
      const result = devEnvironmentOf({ appData, environment: { ...inherited, OUTLORE_DATA_DIR: "/tmp/check" } });
      expect(result.environment.OUTLORE_DATA_DIR).toBe("/tmp/check");
      expect(result.dataFolder).toBe("/tmp/check");
      expect(result.refusal).toBeNull();
    }
  });

  it("never takes an address for the window from outside", () => {
    const { environment } = devEnvironmentOf({ appData, environment: { OUTLORE_APP_URL: "http://elsewhere" } });
    expect(environment.OUTLORE_APP_URL).toBeUndefined();
  });
});

describe("expoEnvironmentOf", () => {
  it("runs Expo without CI, so Metro watches the sources", () => {
    const environment = expoEnvironmentOf(devEnvironmentOf({ appData, environment: { CI: "true" } }).environment);
    expect(environment.CI).toBeUndefined();
    expect(environment.BROWSER).toBe("none");
  });
});

describe("appDataFolderOf", () => {
  it("names Electron's application data folder of each platform", () => {
    expect(appDataFolderOf({ environment: {}, home: "/Users/owner", platform: "darwin" })).toBe(appData);
    expect(appDataFolderOf({ environment: {}, home: "/home/owner", platform: "linux" })).toBe("/home/owner/.config");
    expect(appDataFolderOf({ environment: { XDG_CONFIG_HOME: "/xdg" }, home: "/home/owner", platform: "linux" })).toBe(
      "/xdg",
    );
    expect(appDataFolderOf({ environment: { APPDATA: "/roaming" }, home: "/owner", platform: "win32" })).toBe(
      "/roaming",
    );
  });
});

describe("isServerReadyLine", () => {
  it("knows Expo's own line for the development port, colored or not", () => {
    expect(isServerReadyLine("Waiting on http://localhost:8081")).toBe(true);
    expect(isServerReadyLine("Waiting on \u001B[4mhttp://localhost:8081\u001B[24m")).toBe(true);
    expect(isServerReadyLine("Waiting on http://localhost:8082")).toBe(false);
    expect(isServerReadyLine("Starting Metro Bundler")).toBe(false);
  });
});

describe("isPortTaken", () => {
  const servers: Server[] = [];
  const close = (server: Server) => new Promise((resolve) => server.close(resolve));
  afterEach(async () => {
    await Promise.all(servers.splice(0).map(close));
  });

  const holdOn = (host: string) =>
    new Promise<{ port: number; server: Server }>((resolve, reject) => {
      const server = createServer((socket) => socket.destroy());
      server.once("error", reject);
      server.listen({ host, port: 0 }, () => {
        const address = server.address();
        if (address === null || typeof address === "string") return reject(new Error("no port"));
        resolve({ port: address.port, server });
      });
    });

  it("sees a server on a loopback or a wildcard address, and the port free once it leaves", async () => {
    for (const host of ["127.0.0.1", "0.0.0.0"]) {
      const { port, server } = await holdOn(host);
      servers.push(server);
      expect(await isPortTaken(port)).toBe(true);
      await close(servers.pop() ?? server);
      expect(await isPortTaken(port)).toBe(false);
    }
  });
});

describe("readWatchedFolders", () => {
  it("watches the desktop process and every package, so none the service imports is missed", () => {
    const root = fileURLToPath(new URL("../../../", import.meta.url));
    const watched = readWatchedFolders(root);
    expect(watched).toContain(join(root, "apps", "desktop", "src"));
    for (const name of readdirSync(join(root, "packages")).filter((entry) => !entry.startsWith(".")))
      expect(watched).toContain(join(root, "packages", name, "src"));
    expect(watched).toContain(join(root, "packages", "channel", "src"));
  });
});
