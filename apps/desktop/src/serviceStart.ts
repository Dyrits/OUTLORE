import { join } from "node:path";
import { app, type BrowserWindow, utilityProcess } from "electron";
import { appVersionOf } from "./appVersion.ts";
import { answerServiceUpdates, type ServiceUpdates } from "./serviceUpdates.ts";
import { whisperExecutable } from "./whisper.ts";

/** What starting the service needs of the app around it. */
export type ServiceStartInput = {
  /** The folder the service opens, read again as the environment is built. */
  readonly dataDirectory: () => string;
  /** The app's own folder, beside which the vendored and bridged files sit in a development run. */
  readonly here: string;
  /** The updates the service's calls about updating the host wait for. */
  readonly updates: Promise<ServiceUpdates>;
  /** The owner token, which travels in the endpoint. */
  readonly token: string;
};

/** Starts the local service on Electron's Node and resolves its loopback endpoint. */
export const startService = ({ dataDirectory, here, token, updates }: ServiceStartInput) => {
  const service = utilityProcess.fork(join(here, "service.js"), [], {
    env: {
      ...process.env,
      OUTLORE_DATA_DIR: dataDirectory(),
      ...(app.isPackaged && { OUTLORE_BUNDLED_WHISPER_CLI: join(process.resourcesPath, "whisper", whisperExecutable) }),
      // The stdio-to-HTTP MCP bridge for ACP harnesses without HTTP MCP, shipped as a resource in the installed app and beside the harness source in dev.
      OUTLORE_ACP_MCP_BRIDGE: app.isPackaged
        ? join(process.resourcesPath, "acpMcpBridge.mjs")
        : join(here, "..", "..", "..", "packages", "service", "src", "harness", "acpMcpBridge.mjs"),
      OUTLORE_RELEASE: appVersionOf(),
      OUTLORE_TOKEN: token,
      // The vendored connector servers, shipped as a resource in the installed app and vendored in the repo in dev.
      OUTLORE_VENDOR_DIR: app.isPackaged
        ? join(process.resourcesPath, "vendor")
        : join(here, "..", "..", "..", "packages", "service", "vendor"),
    },
    serviceName: "Outlore service",
    stdio: "inherit",
  });
  app.on("will-quit", () => service.kill());
  // A paired device may ask this host to update; the service cannot reach the updater, so it asks here.
  const answerUpdates = answerServiceUpdates(updates, (message) => service.postMessage(message));
  return new Promise<string>((resolve, reject) => {
    service.once("exit", (code) => reject(new Error(`The service exited with code ${code}`)));
    service.on("message", (message: { type?: string; port?: number }) => {
      answerUpdates(message);
      if (message.type === "ready") resolve(`ws://127.0.0.1:${message.port}/?token=${token}`);
    });
  });
};

/** Loads the app's screens into the window, waiting for a dev server that may still be starting; resolves false when it never answers. */
export const loadAppInto = async (window: BrowserWindow, appUrl: string) => {
  if (app.isPackaged) {
    await window.loadURL(appUrl);
    return true;
  }
  for (let attempt = 0; attempt < 120; attempt++) {
    const isReachable = await fetch(appUrl).then(
      (response) => response.ok,
      () => false,
    );
    if (isReachable) {
      await window.loadURL(appUrl);
      return true;
    }
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  return false;
};
