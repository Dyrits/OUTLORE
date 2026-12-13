// The life of one conversation's shell on screen: opening it, holding typed and run input until it can take it,
// replaying its output in order, and replacing it once it has exited. The shell on the host and the emulator that draws
// it are handed in, so the order of all this is tested without either.

import { messageOf } from "../foundation/client";
import { nextTerminalRunActionOf, shouldAutoRestartTerminalOf } from "./terminalScope";
import type {
  TerminalSession,
  TerminalSessionListener,
  TerminalShell,
  TerminalSize,
  TerminalSurface,
} from "./terminalSessionTypes";

export type {
  ShellFrame,
  TerminalSession,
  TerminalSessionListener,
  TerminalShell,
  TerminalSurface,
} from "./terminalSessionTypes";

const largestSize: TerminalSize = { cols: 500, rows: 200 };
const clampSize = (size: TerminalSize): TerminalSize => ({
  cols: Math.min(largestSize.cols, size.cols),
  rows: Math.min(largestSize.rows, size.rows),
});

/** Creates a stateful controller for one screen's terminal across shells that replace one another. */
export function createTerminalSession(listener: () => TerminalSessionListener): TerminalSession {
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
    const target = shell;
    isRestarting = true;
    void target.close().then(
      () => {
        if (shell !== target) return;
        isRestarting = false;
        listener().onError(null);
        listener().onNewShell();
      },
      (reason) => {
        if (shell !== target) return;
        isRestarting = false;
        pendingCommands.length = 0;
        hasAutoRestarted = false;
        // A shell that never became ready has nothing to write to or to close again, so the next Run opens a new one.
        hasOpenFailed = !isReady;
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
      if (size !== null) void nextShell.resize(clampSize(size)).catch(onFailure);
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
        for (const chunk of early.splice(0)) draw(chunk.data, chunk.sequence);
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
      if (surface === nextSurface) {
        isReady = false;
        surface = null;
      }
      if (shell === nextShell) {
        shell = null;
        isRestarting = false;
      }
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
      // The folder is read now: a shell attached before the flush finishes replaces it, but not this text's.
      const cwd = folder;
      // xterm parses asynchronously, so a flush must finish before reading its buffer.
      open.write("", () => resolve({ cwd, text: open.text() }));
    });

  return { attach, focus: () => surface?.focus(), restart, run, snapshot };
}
