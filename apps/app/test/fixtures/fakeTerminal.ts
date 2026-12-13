import type {
  ShellFrame,
  TerminalSessionListener,
  TerminalShell,
  TerminalSurface,
} from "../../src/terminal/terminalSession";
import { waitUntilSettled } from "./async";

/**
 * A host's shell and an emulator that record what is asked of them, and answer when the test says. The emulator
 * finishes parsing a write at once unless `shouldDeferParse` holds it until `finishParsing`; a close is answered at once
 * unless `shouldDeferClose` holds it until `answerClose` or `refuseClose`.
 */
export function fakeTerminal(
  options: { readonly shouldDeferClose?: boolean; readonly shouldDeferParse?: boolean } = {},
) {
  const calls: string[] = [];
  const drawn: string[] = [];
  let frames: (frame: ShellFrame) => void = () => {};
  let type: (data: string) => void = () => {};
  let resize: () => void = () => {};
  let answerOpen: (opened: Awaited<ReturnType<TerminalShell["open"]>>) => void = () => {};
  let refuseOpen: (reason: Error) => void = () => {};
  let answerClose: () => void = () => {};
  let refuseClose: (reason: Error) => void = () => {};
  const parsing: (() => void)[] = [];
  const record = (call: string) => {
    calls.push(call);
    return Promise.resolve();
  };
  const shell: TerminalShell = {
    close: () => {
      if (!options.shouldDeferClose) return record("close");
      return new Promise<void>((resolve, reject) => {
        calls.push("close");
        answerClose = resolve;
        refuseClose = reject;
      });
    },
    open: () =>
      new Promise((resolve, reject) => {
        calls.push("open");
        answerOpen = resolve;
        refuseOpen = reject;
      }),
    resize: ({ cols, rows }) => record(`resize ${cols}x${rows}`),
    subscribe: (listener) => {
      frames = listener;
      return () => calls.push("unsubscribe");
    },
    write: (data) => record(`write ${data}`),
  };
  let size = { cols: 900, rows: 40 };
  const surface: TerminalSurface = {
    dispose: () => calls.push("dispose"),
    fit: () => size,
    focus: () => {},
    onData: (listener) => {
      type = listener;
      return () => calls.push("stop typing");
    },
    text: () => drawn.join(""),
    watchSize: (listener) => {
      resize = listener;
      return () => calls.push("stop watching size");
    },
    write: (text, done) => {
      drawn.push(text);
      if (!done) return;
      if (options.shouldDeferParse) parsing.push(done);
      else done();
    },
  };
  const heard: string[] = [];
  const listener: TerminalSessionListener = {
    onError: (message) => heard.push(`error ${message}`),
    onExit: (exitCode) => heard.push(`exit ${exitCode}`),
    onNewShell: () => heard.push("new shell"),
    onReady: () => heard.push("ready"),
    onRunningChange: (isRunning) => heard.push(`running ${isRunning}`),
  };
  return {
    answer: async (opened: Partial<Awaited<ReturnType<TerminalShell["open"]>>> = {}) => {
      answerOpen({ cwd: "/work", isRunning: true, output: "", sequence: 0, ...opened });
      await waitUntilSettled();
    },
    answerClose: async () => {
      answerClose();
      await waitUntilSettled();
    },
    calls,
    drawn,
    emit: (frame: ShellFrame) => frames(frame),
    /** Lets the emulator finish parsing what it was given, in order, and so call each write's `done`. */
    finishParsing: async () => {
      for (const done of parsing.splice(0)) done();
      await waitUntilSettled();
    },
    heard,
    listener,
    refuse: async (reason: string) => {
      refuseOpen(new Error(reason));
      await waitUntilSettled();
    },
    refuseClose: async (reason: string) => {
      refuseClose(new Error(reason));
      await waitUntilSettled();
    },
    /** Gives the emulator a new size and says so, as its observer would. */
    resizeTo: (next: { cols: number; rows: number }) => {
      size = next;
      resize();
    },
    shell,
    surface,
    type: (data: string) => type(data),
  };
}
