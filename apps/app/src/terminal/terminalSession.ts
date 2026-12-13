// The life of one conversation's shell on screen: opening it, holding typed and run input until it can take it,
// replaying its output in order, and replacing it once it has exited. The shell on the host and the emulator that draws
// it are handed in, so the order of all this is tested without either.

import { messageOf } from "../foundation/client";
import { nextTerminalRunActionOf, shouldAutoRestartTerminalOf } from "./terminalScope";

/** What the host says of a shell as it runs: a numbered piece of output, or that it has exited. */
export type ShellFrame =
  | { readonly _tag: "Data"; readonly data: string; readonly sequence: number }
  | { readonly _tag: "Exited"; readonly exitCode: number | null };

/** A shell as it stands when opened. */
type ShellSnapshot = {
  readonly cwd: string;
  readonly exitCode?: number | null;
  readonly isRunning: boolean;
  readonly output: string;
  readonly sequence: number;
};

/** The requests and announcements of one shell on the host. */
export interface TerminalShell {
  readonly close: () => Promise<unknown>;
  readonly open: () => Promise<ShellSnapshot>;
  readonly resize: (size: TerminalSize) => Promise<unknown>;
  readonly subscribe: (listener: (frame: ShellFrame) => void) => () => void;
  readonly write: (data: string) => Promise<unknown>;
}

type TerminalSize = { readonly cols: number; readonly rows: number };

/** The emulator that draws a shell. */
export interface TerminalSurface {
  readonly dispose: () => void;
  /** Sizes the emulator to its room, or answers null where it has none. */
  readonly fit: () => TerminalSize | null;
  readonly focus: () => void;
  readonly onData: (listener: (data: string) => void) => () => void;
  readonly text: () => string;
  readonly watchSize: (listener: () => void) => () => void;
  /** Draws text; `done` runs once everything written before it has been parsed. */
  readonly write: (text: string, done?: () => void) => void;
}

/** What the screen is told as the shell's life goes on. */
export interface TerminalSessionListener {
  readonly onError: (message: string | null) => void;
  readonly onExit: (exitCode: number | null) => void;
  /** The shell is being replaced: attach a fresh emulator. */
  readonly onNewShell: () => void;
  readonly onReady: () => void;
  readonly onRunningChange: (isRunning: boolean) => void;
}

const largestSize: TerminalSize = { cols: 500, rows: 200 };

/** One screen's shell over its whole life, across the shells that replace one another. */
export function terminalSessionOf(listener: () => TerminalSessionListener) {
  let isReady = false;
  let isRestarting = false;
  let isRunning = true;
  let hasAutoRestarted = false;
  let hasOpenFailed = false;
  let folder = "";
  let shell: TerminalShell | null = null;
  let surface: TerminalSurface | null = null;
  const pendingCommands: string[] = [];

  const setRunning = (next: boolean) => {
    isRunning = next;
    listener().onRunningChange(next);
  };

  const restart = () => {
    if (isRestarting || shell === null) return;
    isRestarting = true;
    void shell.close().then(
      () => {
        isRestarting = false;
        listener().onError(null);
        listener().onNewShell();
      },
      (reason) => {
        isRestarting = false;
        pendingCommands.length = 0;
        hasAutoRestarted = false;
        listener().onError(messageOf(reason));
      },
    );
  };

  /** Writes a command now, or holds it and brings about a shell that can take it. */
  const run = (input: string) => {
    hasAutoRestarted = false;
    const action = nextTerminalRunActionOf({ hasOpenFailed, isReady, isRestarting, isRunning });
    if (action === "write") {
      void shell?.write(input).catch((reason) => listener().onError(messageOf(reason)));
      surface?.focus();
      return;
    }
    pendingCommands.push(input);
    if (action === "reopen") {
      hasOpenFailed = false;
      listener().onError(null);
      listener().onNewShell();
    } else if (action === "restart") {
      hasAutoRestarted = true;
      restart();
    }
  };

  /** A queued command from a Run button restarts an exited shell once, so that it runs; answers whether it did. */
  const tryAutoRestart = () => {
    const state = { hasAutoRestarted, hasPendingCommands: pendingCommands.length > 0, isRunning: false };
    if (shouldAutoRestartTerminalOf(state)) {
      hasAutoRestarted = true;
      restart();
      return true;
    }
    pendingCommands.length = 0;
    hasAutoRestarted = false;
    return false;
  };

  /** Opens the shell on a fresh emulator; the function answered detaches both. */
  const attach = (nextShell: TerminalShell, nextSurface: TerminalSurface) => {
    let isActive = true;
    let hasExited = false;
    let hasNotifiedExit = false;
    let sequence: number | null = null;
    let stopWatchingSize = () => {};
    const early: { readonly data: string; readonly sequence: number }[] = [];
    const typed: string[] = [];
    shell = nextShell;
    surface = nextSurface;
    isReady = false;
    hasOpenFailed = false;

    const onFailure = (reason: unknown) => {
      if (!isActive) return;
      pendingCommands.length = 0;
      hasAutoRestarted = false;
      listener().onError(String(reason));
    };
    const send = (data: string) => void nextShell.write(data).catch(onFailure);
    // Output that arrives before the shell's snapshot waits for it, and only what the snapshot lacks is drawn.
    const draw = (data: string, next: number) => {
      if (sequence === null) {
        early.push({ data, sequence: next });
        return;
      }
      if (next > sequence) {
        nextSurface.write(data);
        sequence = next;
      }
    };
    const notifyExit = (exitCode: number | null) => {
      if (hasNotifiedExit) return;
      hasNotifiedExit = true;
      listener().onExit(exitCode);
    };
    const resize = () => {
      if (!isActive) return;
      const size = nextSurface.fit();
      if (size === null) return;
      void nextShell
        .resize({ cols: Math.min(largestSize.cols, size.cols), rows: Math.min(largestSize.rows, size.rows) })
        .catch(onFailure);
    };
    const unsubscribe = nextShell.subscribe((frame) => {
      if (!isActive) return;
      if (frame._tag === "Data") draw(frame.data, frame.sequence);
      else {
        hasExited = true;
        setRunning(false);
        notifyExit(frame.exitCode);
      }
    });
    const stopTyping = nextSurface.onData((data) => {
      if (isReady) send(data);
      else typed.push(data);
    });
    void nextShell
      .open()
      .then((opened) => {
        if (!isActive) return;
        const isShellRunning = opened.isRunning && !hasExited;
        folder = opened.cwd;
        setRunning(isShellRunning);
        if (!isShellRunning) {
          if (tryAutoRestart()) return;
          notifyExit(opened.exitCode ?? null);
        }
        sequence = opened.sequence;
        nextSurface.write(opened.output);
        for (const chunk of early) draw(chunk.data, chunk.sequence);
        nextSurface.write("", () => {
          if (!isActive) return;
          if (!isRunning && pendingCommands.length > 0 && tryAutoRestart()) return;
          isReady = true;
          hasAutoRestarted = false;
          for (const data of [...typed.splice(0), ...pendingCommands.splice(0)]) send(data);
          listener().onReady();
        });
        resize();
        stopWatchingSize = nextSurface.watchSize(resize);
        nextSurface.focus();
      })
      .catch((reason) => {
        if (!isActive) return;
        hasOpenFailed = true;
        onFailure(reason);
      });
    return () => {
      isActive = false;
      isReady = false;
      surface = null;
      stopWatchingSize();
      stopTyping();
      unsubscribe();
      nextSurface.dispose();
    };
  };

  /** The folder and text of the open shell, to attach to a message. */
  const snapshot = () =>
    new Promise<{ cwd: string; text: string }>((resolve, reject) => {
      const open = surface;
      if (open === null || !isReady) {
        reject(new Error("Wait for the terminal to open before sending."));
        return;
      }
      // xterm parses asynchronously, so a flush must finish before reading its buffer.
      open.write("", () => resolve({ cwd: folder, text: open.text() }));
    });

  return { attach, focus: () => surface?.focus(), restart, run, snapshot };
}
