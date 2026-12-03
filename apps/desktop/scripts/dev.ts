// Starts the Expo web dev server and Electron together; stopping either stops both.
// The interface hot-reloads from the Expo server. A change to the desktop main process or to a package's sources
// rebuilds dist/ and relaunches Electron, which restarts the service and stops its running turns.
import { type ChildProcess, spawn, spawnSync } from "node:child_process";
import { type FSWatcher, watch } from "node:fs";
import { createRequire } from "node:module";
import { homedir } from "node:os";
import { join } from "node:path";
import { createInterface } from "node:readline";
import {
  appDataFolderOf,
  devEnvironmentOf,
  devPort,
  devUrl,
  expoEnvironmentOf,
  isPortTaken,
  isServerReadyLine,
  watchedFoldersOf,
} from "./devSetup.ts";

const root = join(import.meta.dir, "..", "..", "..");
const desktop = join(root, "apps", "desktop");
// The Electron binary itself, so killing it stops the app and its service rather than a wrapper around them.
const electronBinary = createRequire(join(desktop, "package.json"))("electron") as string;

const appData = appDataFolderOf({ environment: process.env, home: homedir(), platform: process.platform });
const { dataFolder, environment, notice, refusal } = devEnvironmentOf({ appData, environment: process.env });
const quitBeforeStarting = (reason: string) => {
  console.error(reason);
  process.exit(1);
};
if (notice !== null) console.log(notice);
if (refusal !== null) quitBeforeStarting(refusal);
// Another server on the port would hand the window its interface, so nothing starts beside it.
if (await isPortTaken(devPort))
  quitBeforeStarting(
    `Port ${devPort} is already in use, probably by a development server that is still running, here or in another checkout. Stop it and run this again. On macOS and Linux, \`lsof -nP -iTCP:${devPort} -sTCP:LISTEN\` shows what holds it.`,
  );
console.log(`Development data: ${dataFolder}`);

// Expo's output goes through this process, so Expo takes no keyboard input and asks no questions, while `CI`, which
// would also silence it, stays unset: Metro watches the sources.
const expo = spawn("bunx", ["expo", "start", "--port", String(devPort)], {
  cwd: join(root, "apps", "app"),
  env: expoEnvironmentOf(environment),
  stdio: ["ignore", "pipe", "inherit"],
});
let electron: ChildProcess | null = null;
let isRelaunching = false;
let isStopping = false;
let pending: ReturnType<typeof setTimeout> | undefined;
let readyDeadline: ReturnType<typeof setTimeout> | undefined;
const watchers: FSWatcher[] = [];

const runningChildren = () =>
  [expo, electron].filter((child) => child !== null && child.exitCode === null && child.signalCode === null);

/** Ends the whole run: nothing keeps watching, and a child that ignores the request is killed. */
const stop = (exitCode = 0) => {
  if (isStopping) return;
  isStopping = true;
  process.exitCode = exitCode;
  clearTimeout(pending);
  clearTimeout(readyDeadline);
  for (const watcher of watchers) watcher.close();
  for (const child of runningChildren()) child?.kill();
  setTimeout(() => {
    for (const child of runningChildren()) child?.kill("SIGKILL");
  }, 10_000).unref();
};

const launchElectron = () => {
  const child = spawn(electronBinary, ["dist/main.js"], {
    cwd: desktop,
    env: { ...environment, OUTLORE_APP_URL: devUrl },
    stdio: "inherit",
  });
  electron = child;
  child.on("error", (error) => {
    console.error(`Electron did not start: ${error.message}`);
    stop(1);
  });
  // Closing the window ends the session; a relaunch replaces the process instead.
  child.on("exit", () => {
    if (isRelaunching || isStopping) return;
    console.log("Outlore Dev closed; stopping the development server.");
    stop();
  });
};

const relaunchElectron = () => {
  // Before the first launch, and while one is waiting for the old process to leave, the new build is picked up anyway.
  if (isStopping || isRelaunching || electron === null) return;
  isRelaunching = true;
  electron.once("exit", () => {
    isRelaunching = false;
    if (!isStopping) launchElectron();
  });
  electron.kill();
};

const rebuild = () => {
  const build = spawnSync(process.execPath, ["run", "build"], { cwd: desktop, env: environment, stdio: "inherit" });
  if (build.status !== 0) {
    console.error("The build failed; Electron keeps running the last build that worked.");
    return;
  }
  relaunchElectron();
};

// The window opens once this run's own server says it listens.
readyDeadline = setTimeout(() => {
  console.error(`Expo did not report a server on ${devUrl} within two minutes.`);
  stop(1);
}, 120_000);
createInterface({ input: expo.stdout }).on("line", (line) => {
  console.log(line);
  if (electron !== null || isStopping || !isServerReadyLine(line)) return;
  clearTimeout(readyDeadline);
  launchElectron();
});
expo.on("error", (error) => {
  console.error(`Expo did not start: ${error.message}`);
  stop(1);
});
expo.on("exit", (code) => {
  if (isStopping) return;
  console.log("The Expo server stopped; closing Outlore Dev.");
  stop(code ?? 0);
});

// Saves arrive in bursts, so the rebuild waits until they settle.
for (const source of watchedFoldersOf(root))
  watchers.push(
    watch(source, { recursive: true }, () => {
      clearTimeout(pending);
      pending = setTimeout(rebuild, 300);
    }),
  );

for (const signal of ["SIGHUP", "SIGINT", "SIGTERM"] as const) process.on(signal, () => stop());
// Nothing outlives this process, however it ends.
process.on("exit", () => {
  for (const child of runningChildren()) child?.kill();
});
