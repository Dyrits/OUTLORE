import type { ServiceClient } from "../foundation/client";
import { type TerminalScope, terminalKeyOf } from "./terminalScope";
import type { TerminalShell } from "./terminalSession";

/** One conversation's shell reached through the host's client. */
export const terminalShellOf = (
  client: ServiceClient,
  { cwd, id, scope }: { readonly cwd: string | null; readonly id: string; readonly scope: TerminalScope },
): TerminalShell => ({
  close: () => client.request({ _tag: "CloseTerminal", id }),
  open: () => client.request({ _tag: "OpenTerminal", cwd, id }),
  resize: ({ cols, rows }) => client.request({ _tag: "ResizeTerminal", cols, id, rows }),
  subscribe: (listener) => {
    // The shell's frames carry its full key, scope included, so a screen shows only the shells its fence covers.
    const key = terminalKeyOf(scope, id);
    return client.subscribeTerminals((frame) => {
      if (frame.id !== key) return;
      listener(
        frame._tag === "TerminalData"
          ? { _tag: "Data", data: frame.data, sequence: frame.sequence }
          : { _tag: "Exited", exitCode: frame.exitCode ?? null },
      );
    });
  },
  write: (data) => client.request({ _tag: "WriteTerminalInput", data, id }),
});
