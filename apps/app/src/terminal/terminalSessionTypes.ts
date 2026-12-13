/** What the host says of a shell as it runs: a numbered piece of output, or that it has exited. */
export type ShellFrame =
  | { readonly _tag: "Data"; readonly data: string; readonly sequence: number }
  | { readonly _tag: "Exited"; readonly exitCode: number | null };

/** A shell as it stands when opened. */
export type ShellSnapshot = {
  readonly cwd: string;
  readonly exitCode?: number | null;
  readonly isRunning: boolean;
  readonly output: string;
  readonly sequence: number;
};

/** Terminal dimensions in character columns and rows. */
export type TerminalSize = { readonly cols: number; readonly rows: number };

/** The requests and announcements of one shell on the host. */
export interface TerminalShell {
  readonly close: () => Promise<unknown>;
  readonly open: () => Promise<ShellSnapshot>;
  readonly resize: (size: TerminalSize) => Promise<unknown>;
  readonly subscribe: (listener: (frame: ShellFrame) => void) => () => void;
  readonly write: (data: string) => Promise<unknown>;
}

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

/** The controller for one conversation's terminal across shells that replace one another. */
export interface TerminalSession {
  /** Opens the shell on a fresh emulator; the function returned detaches both. */
  readonly attach: (nextShell: TerminalShell, nextSurface: TerminalSurface) => () => void;
  /** Focuses the active emulator, if one is attached. */
  readonly focus: () => void;
  /** Closes the current shell and asks the screen for a fresh emulator. */
  readonly restart: () => void;
  /** Writes a command now, or holds it and brings about a shell that can take it. */
  readonly run: (input: string) => void;
  /** Reads the folder and text of the open shell to attach to a message. */
  readonly snapshot: () => Promise<{ cwd: string; text: string }>;
}
