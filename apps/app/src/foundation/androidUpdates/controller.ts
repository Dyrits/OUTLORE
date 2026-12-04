import type { AppUpdateSettings, FoundRelease } from "@outlore/contracts";
import { canLookPast, isNewerVersion, isReturnCheckDue } from "@outlore/contracts";
import { messageOf } from "../client";
import type { UpdateState, UpdateStatus } from "../updateState";
import { type AndroidUpdateOptions, checkIntervalMilliseconds, type WaitingUpdate } from "./controllerTypes";
import { createReleaseReader, type ReleaseReader } from "./releaseReader";
import {
  apkRequestOf,
  availableOf,
  listedHashOf,
  meteredNoteOf,
  type NewerLookNote,
  noteOfFailedDownload,
  readyAgainOf,
  readyOf,
  requireListedHash,
  statusOfFailedDownload,
} from "./releaseStatus";

// The installer and option types live in their own file; they are re-exported so the controller stays the one import.
export { type AndroidInstaller, type AndroidUpdateOptions, checkIntervalMilliseconds } from "./controllerTypes";

/**
 * Owns what the phone's app knows about its updates: whether checking is on, when it last checked, and where an update
 * stands. As on the desktop it checks at start, every six hours, and when the owner returns after half an hour, goes on
 * looking while an update waits so a newer one replaces it, and never installs until asked; unlike it, a release found
 * on mobile data waits for the owner before it downloads (app-updates, The Android app).
 */
export class AndroidUpdateController {
  private readonly listeners = new Set<(state: UpdateState) => void>();
  private found: FoundRelease | null = null;
  /** The file Android's confirmation was last opened for: the app never learns when the owner has answered it. */
  private handedToAndroid: string | null = null;
  /** How often an install was asked for, so a replacement download never starts under one. */
  private installs = 0;
  private readonly reader: ReleaseReader;
  private running: Promise<void> | null = null;
  private settings: AppUpdateSettings;
  private status: UpdateStatus;
  private stopRepeating: (() => void) | null = null;

  constructor(private readonly options: AndroidUpdateOptions) {
    this.reader = createReleaseReader(options);
    try {
      this.settings = options.settings.read();
    } catch (reason) {
      this.settings = { isEnabled: false, lastCheckedAt: null };
      this.status = { _tag: "Unsupported", reason: `Could not read update settings: ${messageOf(reason)}` };
      return;
    }
    this.status = options.isDevelopment
      ? { _tag: "Unsupported", reason: "A development build does not update itself." }
      : options.installer.isStoreInstall()
        ? { _tag: "Unsupported", reason: "A store installed Outlore, so the store updates it." }
        : { _tag: "Idle", note: null };
  }

  /** The current state, as the screens show it. */
  state(): UpdateState {
    return {
      currentVersion: this.options.currentVersion,
      isEnabled: this.settings.isEnabled,
      lastCheckedAt: this.settings.lastCheckedAt,
      status: this.status,
    };
  }

  /** Calls the listener with every new state; returns what stops it. */
  subscribe(listener: (state: UpdateState) => void) {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  }

  /** Starts the schedule: a check now, then every six hours. Nothing while checking is off or the build cannot update. */
  start() {
    if (this.status._tag === "Unsupported" || !this.settings.isEnabled) return;
    this.stopRepeating ??= this.options.repeat(() => void this.check(), checkIntervalMilliseconds);
    void this.check();
  }

  /** Looks again on return to the foreground when the last look ended half an hour ago or more. */
  checkIfDue() {
    if (isReturnCheckDue(this.settings.lastCheckedAt, this.options.now())) void this.check();
  }

  /** Looks for a newer release now, also past one that waits. Asks no one while checking is off or an update is under way. */
  check(): Promise<UpdateState> {
    if (!this.settings.isEnabled) return Promise.resolve(this.state());
    if (this.running !== null) return this.running.then(() => this.state());
    if (!canLookPast(this.status)) return Promise.resolve(this.state());
    this.running ??= this.run().finally(() => {
      this.running = null;
    });
    return this.running.then(() => this.state());
  }

  /** Turns checking on or off, and keeps it for the next start. Turning it on checks at once. */
  async setEnabled(isEnabled: boolean): Promise<UpdateState> {
    const next = { ...this.settings, isEnabled };
    this.options.settings.write(next);
    this.settings = next;
    if (!isEnabled) {
      this.reader.abort();
      this.stopRepeating?.();
      this.stopRepeating = null;
      this.publish();
      return this.state();
    }
    if (this.status._tag !== "Unsupported")
      this.stopRepeating ??= this.options.repeat(() => void this.check(), checkIntervalMilliseconds);
    this.publish();
    await this.running;
    return this.check();
  }

  /** Downloads the release that waits on mobile data. Refused when nothing was offered. */
  async download(): Promise<UpdateState> {
    if (!this.settings.isEnabled || this.status._tag !== "Available" || this.found === null)
      throw new Error("There is nothing to download.");
    await this.fetchApk(this.found, true);
    return this.state();
  }

  /** Whether Android already lets this app install updates. */
  canInstall(): Promise<boolean> {
    return Promise.resolve(this.options.installer.canInstallPackages());
  }

  /** Opens Android's setting where the owner allows this app to install updates. */
  allowInstalling(): Promise<void> {
    return this.options.installer.allowInstalling();
  }

  /** Opens Android's confirmation for the downloaded update. Refused unless one is ready and Android allows it. */
  async install(): Promise<void> {
    if (this.status._tag !== "Ready" || this.found === null) throw new Error("There is no update ready to install.");
    const ready = this.status;
    if (!this.options.installer.canInstallPackages())
      throw new Error("Android has not been told to allow Outlore to install updates yet.");
    this.installs++;
    this.handedToAndroid = this.found.installer.name;
    await this.options.installer.install(this.handedToAndroid).catch((reason: unknown) => {
      this.status = { _tag: "Failed", message: messageOf(reason), pageUrl: ready.pageUrl };
      this.publish();
      throw reason;
    });
  }

  private async run() {
    // An update that waits stays ready to install while a newer one is looked for.
    const waiting: WaitingUpdate | null =
      this.status._tag === "Ready" && this.found !== null
        ? { installsBefore: this.installs, release: this.found, status: this.status }
        : null;
    if (waiting === null) {
      this.found = null;
      this.status = { _tag: "Checking" };
      this.publish();
    }
    try {
      const { note, release: found } = await this.reader.find();
      if (waiting !== null) await this.replace(waiting, found);
      else if (found === null) this.status = { _tag: "Idle", note };
      else {
        this.found = found;
        if (!this.settings.isEnabled || this.options.installer.isNetworkMetered()) this.status = availableOf(found);
        else await this.fetchApk(found, false);
      }
    } catch (reason) {
      if (waiting !== null) this.keep(waiting, this.noteWhileOnOf({ newerFailure: messageOf(reason) }));
      else
        this.status = this.settings.isEnabled
          ? { _tag: "Failed", message: messageOf(reason), pageUrl: null }
          : { _tag: "Idle", note: null };
    }
    this.settings = { ...this.settings, lastCheckedAt: this.options.now() };
    try {
      this.options.settings.write(this.settings);
    } catch {
      // A failed timestamp save does not change the result, and the switch is saved independently before changing.
    }
    this.publish();
  }

  /** Goes on from a look made while an update waits: only a newer release takes its place, and only on Wi-Fi. */
  private async replace(waiting: WaitingUpdate, found: FoundRelease | null) {
    if (!this.settings.isEnabled || found === null || !isNewerVersion(found.version, waiting.release.version))
      return this.keep(waiting);
    if (this.options.installer.isNetworkMetered()) return this.keep(waiting, meteredNoteOf(found.version));
    await this.fetchApk(found, false, waiting);
  }

  /** Leaves the waiting update ready, saying what became of the look for a newer one. */
  private keep(waiting: WaitingUpdate, note: NewerLookNote = {}) {
    this.found = waiting.release;
    this.status = readyAgainOf(waiting.status, note);
  }

  /** What a look has to say beside a waiting update; nothing once the owner has turned looking off. */
  private noteWhileOnOf(note: NewerLookNote): NewerLookNote {
    return this.settings.isEnabled ? note : {};
  }

  /**
   * Downloads the APK and keeps it only when its hash is the one the release lists. As a replacement for a waiting
   * update, it leaves that one ready unless the new file arrives whole, which is when Android's side removes it.
   */
  private async fetchApk(release: FoundRelease, shouldAllowMetered: boolean, waiting: WaitingUpdate | null = null) {
    const { installer } = this.options;
    const fileName = release.installer.name;
    const showDownloading = (percent: number) => {
      this.status = { _tag: "Downloading", percent, version: release.version };
      this.publish();
    };
    if (waiting === null) showDownloading(0);
    /** Whether the new file arrived whole, which removes the waiting one unless Android's confirmation was opened for it. */
    let hasReplacedFiles = false;
    try {
      const sums = await this.reader.checksums(release.sumsUrl);
      if (!this.settings.isEnabled) {
        if (waiting === null) this.status = availableOf(release);
        else this.keep(waiting);
        return;
      }
      const sha512 = listedHashOf(sums, release);
      if (waiting !== null) {
        // Android may still be reading the waiting file: the replacement waits for the next look.
        if (this.installs !== waiting.installsBefore) return this.keep(waiting);
        this.found = release;
        showDownloading(0);
      }
      const request = { keptFileName: this.handedToAndroid, shouldAllowMetered };
      const hash = await installer.download(
        apkRequestOf(release, this.options.currentVersion, request),
        showDownloading,
      );
      hasReplacedFiles = true;
      requireListedHash(hash, sha512, release);
      this.status = readyOf(release);
    } catch (reason) {
      await installer.discard(fileName).catch(() => void 0);
      if (waiting !== null && (!hasReplacedFiles || waiting.release.installer.name === this.handedToAndroid))
        this.keep(waiting, this.noteWhileOnOf(noteOfFailedDownload(reason, release.version)));
      else this.status = statusOfFailedDownload(reason, release, this.settings.isEnabled);
    } finally {
      this.publish();
    }
  }

  private publish() {
    const state = this.state();
    for (const listener of this.listeners) listener(state);
  }
}
