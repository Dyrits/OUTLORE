import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { UpdateState } from "../../../app/src/foundation/updateState.ts";
import { UpdateController } from "../../src/updates/controller.ts";
import type { CheckResult, ReadyUpdate, Updater } from "../../src/updates/updater.ts";

/** A check that ends with 0.1.2 downloaded. */
export const ready: CheckResult = {
  _tag: "Ready",
  update: { notes: "Breaking: reset", pageUrl: "https://example.test/r", version: "0.1.2-Prototype" },
};

/** A check that ends with 0.1.3 downloaded. */
export const newer: CheckResult = {
  _tag: "Ready",
  update: { notes: "Fixes", pageUrl: "https://example.test/s", version: "0.1.3-Prototype" },
};
/** An answer of a check that finds nothing. */
export const nothingNewer = async (): Promise<CheckResult> => ({ _tag: "Nothing", note: null });

/** A stand-in updater that answers from a script and counts what it was asked. */
export const standInUpdater = (answers: (() => Promise<CheckResult>)[]) => {
  const calls = { checks: 0, installs: 0 };
  /** What the updater could still install, as the test sets it. */
  const held: { update: ReadyUpdate | null } = { update: null };
  const updater: Updater = {
    async check(report) {
      calls.checks++;
      if (held.update === null) report(40, "0.1.2-Prototype");
      const answer = answers.shift();
      if (answer === undefined) throw new Error("No answer left.");
      const result = await answer();
      if (result._tag === "Ready") held.update = result.update;
      return result;
    },
    async install() {
      calls.installs++;
    },
    waiting: () => held.update,
  };
  return { calls, held, updater };
};

/** A controller over a stand-in updater, with a settings file of its own and a clock the test sets. */
export const controllerOf = (updater: Updater | null, options: { earlierFailure?: string; settings?: object } = {}) => {
  const folder = mkdtempSync(join(tmpdir(), "outlore-updates-"));
  const settingsFile = join(folder, "updates.json");
  if (options.settings !== undefined) writeFileSync(settingsFile, JSON.stringify(options.settings));
  const timers: { run: () => void; milliseconds: number; stopped: boolean }[] = [];
  const clock = { now: 1_000 };
  const controller = new UpdateController({
    currentVersion: "0.1.1-Prototype",
    earlierFailure: options.earlierFailure ?? null,
    now: () => clock.now,
    repeat: (run, milliseconds) => {
      const timer = { milliseconds, run, stopped: false };
      timers.push(timer);
      return () => {
        timer.stopped = true;
      };
    },
    settingsFile,
    unsupportedReason: updater === null ? "Updates apply to the installed app." : null,
    updater,
  });
  const seen: UpdateState[] = [];
  controller.subscribe((state) => seen.push(state));
  return { clock, controller, seen, settingsFile, timers };
};
