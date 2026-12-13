import { FitAddon } from "@xterm/addon-fit";
import { type ITerminalOptions, Terminal } from "@xterm/xterm";
import type { TerminalSurface } from "./terminalSession";
import { terminalTextOf } from "./terminalSnapshot";

/** Mounts an xterm emulator into an element of the page, returning its surface and the emulator itself for restyling. */
export function mountXtermSurface(element: HTMLElement, look: ITerminalOptions) {
  const terminal = new Terminal({ ...look, cursorBlink: true, fontSize: 13, scrollback: 3000 });
  const fit = new FitAddon();
  terminal.loadAddon(fit);
  terminal.open(element);
  const surface: TerminalSurface = {
    dispose: () => terminal.dispose(),
    fit: () => {
      if (element.clientWidth === 0 || element.clientHeight === 0) return null;
      fit.fit();
      return { cols: terminal.cols, rows: terminal.rows };
    },
    focus: () => terminal.focus(),
    onData: (listener) => {
      const subscription = terminal.onData(listener);
      return () => subscription.dispose();
    },
    text: () => terminalTextOf(terminal.buffer.active),
    watchSize: (listener) => {
      const observer = new ResizeObserver(listener);
      observer.observe(element);
      return () => observer.disconnect();
    },
    write: (text, done) => terminal.write(text, done),
  };
  return { surface, terminal };
}
