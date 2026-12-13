import { ClientFrameJson, type Request } from "@outlore/contracts";
import type { OpenTransport, TransportHandlers } from "@outlore/controller";
import { Schema } from "effect";
import { afterEach, describe, expect, it } from "vitest";
import { ServiceClient } from "../../src/foundation/client";
import type { ShellFrame } from "../../src/terminal/terminalSession";
import { terminalShellOf } from "../../src/terminal/terminalShell";
import { waitUntilSettled } from "../fixtures/async";

const cleanups: Array<() => void> = [];

afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup();
});

const connectFakeTerminalClient = async () => {
  const requests: Request[] = [];
  let handlers: TransportHandlers | null = null;
  const open: OpenTransport = (nextHandlers) => {
    handlers = nextHandlers;
    queueMicrotask(nextHandlers.onOpen);
    return {
      close: () => {},
      isOpen: true,
      send: (raw) => {
        const frame = Schema.decodeUnknownSync(ClientFrameJson)(raw);
        requests.push(frame.request);
        const value =
          frame.request._tag === "OpenTerminal"
            ? { cwd: "/work", exitCode: null, isRunning: true, output: "", sequence: 0 }
            : null;
        queueMicrotask(() => handlers?.onText(JSON.stringify({ _tag: "Success", id: frame.id, value })));
      },
    };
  };
  const client = await ServiceClient.connectThrough(open, "studio");
  cleanups.push(() => client.close());
  const push = (frame: unknown) => handlers?.onText(JSON.stringify(frame));
  return { client, push, requests };
};

describe("bridging a conversation terminal shell to the service client", () => {
  it("delivers only frames whose scoped key matches the shell's fence", async () => {
    const { client, push } = await connectFakeTerminalClient();
    const shell = terminalShellOf(client, { cwd: "/work", id: "quest:/work", scope: "remote" });
    const received: ShellFrame[] = [];
    const unsubscribe = shell.subscribe((frame) => received.push(frame));

    push({ _tag: "TerminalData", data: "wrong-scope", id: "host:quest:/work", sequence: 1 });
    push({ _tag: "TerminalData", data: "other-thread", id: "remote:other:/work", sequence: 2 });
    push({ _tag: "TerminalData", data: "ours", id: "remote:quest:/work", sequence: 3 });
    push({ _tag: "TerminalExit", exitCode: 0, id: "host:quest:/work" });
    push({ _tag: "TerminalExit", exitCode: 7, id: "remote:quest:/work" });
    await waitUntilSettled();
    unsubscribe();

    expect(received).toEqual([
      { _tag: "Data", data: "ours", sequence: 3 },
      { _tag: "Exited", exitCode: 7 },
    ]);
  });

  it("forwards open, resize, write, and close requests with the bare terminal id", async () => {
    const { client, requests } = await connectFakeTerminalClient();
    const shell = terminalShellOf(client, { cwd: "/work", id: "quest:/work", scope: "host" });
    await shell.open();
    await shell.resize({ cols: 100, rows: 30 });
    await shell.write("ls\r");
    await shell.close();
    expect(requests).toEqual([
      { _tag: "OpenTerminal", cwd: "/work", id: "quest:/work" },
      { _tag: "ResizeTerminal", cols: 100, id: "quest:/work", rows: 30 },
      { _tag: "WriteTerminalInput", data: "ls\r", id: "quest:/work" },
      { _tag: "CloseTerminal", id: "quest:/work" },
    ]);
  });
});
