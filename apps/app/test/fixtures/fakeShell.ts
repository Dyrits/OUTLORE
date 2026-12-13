import type {
  ShellFrame,
  TerminalSessionListener,
  TerminalShell,
  TerminalSurface,
} from "../../src/terminal/terminalSession";

/** A host's shell and an emulator that record what is asked of them, and answer when the test says. */
export function fakeTerminal() {
  const calls: string[] = [];
  const drawn: string[] = [];
  let frames: (frame: ShellFrame) => void = () => {};
  let type: (data: string) => void = () => {};
  let answerOpen: (opened: Awaited<ReturnType<TerminalShell["open"]>>) => void = () => {};
  let refuseOpen: (reason: Error) => void = () => {};
  const record = (call: string) => {
    calls.push(call);
    return Promise.resolve();
  };
  const shell: TerminalShell = {
    close: () => record("close"),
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
  const surface: TerminalSurface = {
    dispose: () => calls.push("dispose"),
    fit: () => ({ cols: 900, rows: 40 }),
    focus: () => {},
    onData: (listener) => {
      type = listener;
      return () => {};
    },
    text: () => drawn.join(""),
    watchSize: () => () => {},
    write: (text, done) => {
      drawn.push(text);
      done?.();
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
      await settled();
    },
    calls,
    drawn,
    emit: (frame: ShellFrame) => frames(frame),
    heard,
    listener,
    refuse: async (reason: string) => {
      refuseOpen(new Error(reason));
      await settled();
    },
    shell,
    surface,
    type: (data: string) => type(data),
  };
}

/** Lets every promise already answered run its handlers. */
export const settled = () => new Promise((resolve) => setTimeout(resolve, 0));
