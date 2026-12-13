import { describe, expect, it } from "vitest";
import { createTerminalSession } from "../../src/terminal/terminalSession";
import { waitUntilSettled } from "../fixtures/async";
import { fakeTerminal } from "../fixtures/fakeTerminal";

const opened = (options?: { readonly shouldDeferClose?: boolean }) => {
  const host = fakeTerminal(options);
  const session = createTerminalSession(() => host.listener);
  const detach = session.attach(host.shell, host.surface);
  return { detach, host, session };
};
const writes = (calls: ReadonlyArray<string>) => calls.filter((call) => call.startsWith("write "));

describe("running a conversation's terminal session", () => {
  it("holds typed and run input until the shell opens, typed input first", async () => {
    const { host, session } = opened();
    session.run("ls\r");
    host.type("y");
    expect(writes(host.calls)).toEqual([]);
    await host.answer();
    expect(writes(host.calls)).toEqual(["write y", "write ls\r"]);
    expect(host.heard).toContain("ready");
  });

  it("writes a command immediately when the shell is open and running", async () => {
    const { host, session } = opened();
    await host.answer();
    session.run("pwd\r");
    expect(writes(host.calls)).toEqual(["write pwd\r"]);
  });

  it("draws the snapshot, then only output newer than the snapshot", async () => {
    const { host } = opened();
    host.emit({ _tag: "Data", data: "old", sequence: 4 });
    host.emit({ _tag: "Data", data: "new", sequence: 6 });
    await host.answer({ output: "snapshot;", sequence: 5 });
    host.emit({ _tag: "Data", data: "late", sequence: 6 });
    host.emit({ _tag: "Data", data: "next", sequence: 7 });
    expect(host.drawn.join("")).toBe("snapshot;newnext");
  });

  it("clamps requested terminal dimensions to the host's limits", async () => {
    const { host } = opened();
    await host.answer();
    host.resizeTo({ cols: 80, rows: 900 });
    expect(host.calls.filter((call) => call.startsWith("resize "))).toEqual(["resize 500x40", "resize 80x200"]);
  });

  it("notifies exit at most once per shell", async () => {
    const { host } = opened();
    await host.answer();
    host.emit({ _tag: "Exited", exitCode: 2 });
    host.emit({ _tag: "Exited", exitCode: 2 });
    expect(host.heard.filter((event) => event.startsWith("exit"))).toEqual(["exit 2"]);
  });

  it("replaces an exited shell when a new command is run", async () => {
    const { detach, host, session } = opened();
    await host.answer();
    host.emit({ _tag: "Exited", exitCode: 2 });
    session.run("again\r");
    await waitUntilSettled();
    expect(host.calls).toContain("close");
    expect(host.heard).toContain("new shell");
    detach();
    session.attach(host.shell, host.surface);
    await host.answer();
    expect(writes(host.calls)).toEqual(["write again\r"]);
  });

  it("restarts a shell found already exited once for a waiting command, then drops it", async () => {
    const { detach, host, session } = opened();
    session.run("make\r");
    await host.answer({ exitCode: 0, isRunning: false });
    expect(host.calls.filter((call) => call === "close")).toEqual(["close"]);
    detach();
    session.attach(host.shell, host.surface);
    await host.answer({ exitCode: 0, isRunning: false });
    expect(host.calls.filter((call) => call === "close")).toEqual(["close"]);
    expect(writes(host.calls)).toEqual([]);
  });

  it("reopens for the next command after opening failed", async () => {
    const { detach, host, session } = opened();
    await host.refuse("no folder");
    expect(host.heard).toContain("error Error: no folder");
    session.run("ls\r");
    expect(host.heard.slice(-2)).toEqual(["error null", "new shell"]);
    detach();
    session.attach(host.shell, host.surface);
    await host.answer();
    expect(writes(host.calls)).toEqual(["write ls\r"]);
  });

  it("returns the terminal text to attach only once it has opened", async () => {
    const { host, session } = opened();
    await expect(session.snapshot()).rejects.toThrow("Wait for the terminal to open");
    await host.answer({ output: "$ done" });
    await expect(session.snapshot()).resolves.toEqual({ cwd: "/work", text: "$ done" });
  });

  it("ignores late events after detaching before open completes", async () => {
    const { detach, host } = opened();
    detach();
    await host.answer({ output: "ignored" });
    host.emit({ _tag: "Exited", exitCode: 1 });
    expect(host.drawn).toEqual([]);
    expect(host.heard).toEqual([]);
    expect(host.calls).toEqual(["open", "stop typing", "unsubscribe", "dispose"]);
  });

  it("ignores a restart close that finishes after the shell has been detached", async () => {
    const { detach, host, session } = opened({ shouldDeferClose: true });
    await host.answer();
    session.restart();
    detach();
    await host.answerClose();
    expect(host.heard).not.toContain("new shell");
  });

  it("releases typing, frames, size and emulator when an open shell is detached", async () => {
    const { detach, host } = opened();
    await host.answer();
    detach();
    expect(host.calls.slice(-4)).toEqual(["stop watching size", "stop typing", "unsubscribe", "dispose"]);
  });
});
