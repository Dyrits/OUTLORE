import { describe, expect, it } from "vitest";
import { terminalSessionOf } from "../../src/terminal/terminalSession";
import { fakeTerminal, settled } from "../fixtures/fakeShell";

const opened = () => {
  const host = fakeTerminal();
  const session = terminalSessionOf(() => host.listener);
  const detach = session.attach(host.shell, host.surface);
  return { detach, host, session };
};
const writes = (calls: ReadonlyArray<string>) => calls.filter((call) => call.startsWith("write "));

describe("a conversation's shell", () => {
  it("holds typed and run input until it has opened, typed input first", async () => {
    const { host, session } = opened();
    session.run("ls\r");
    host.type("y");
    expect(writes(host.calls)).toEqual([]);
    await host.answer();
    expect(writes(host.calls)).toEqual(["write y", "write ls\r"]);
    expect(host.heard).toContain("ready");
  });

  it("writes a command at once when it is open and running", async () => {
    const { host, session } = opened();
    await host.answer();
    session.run("pwd\r");
    expect(writes(host.calls)).toEqual(["write pwd\r"]);
  });

  it("draws the snapshot, then only the output the snapshot lacks", async () => {
    const { host } = opened();
    host.emit({ _tag: "Data", data: "old", sequence: 4 });
    host.emit({ _tag: "Data", data: "new", sequence: 6 });
    await host.answer({ output: "snapshot;", sequence: 5 });
    host.emit({ _tag: "Data", data: "late", sequence: 6 });
    host.emit({ _tag: "Data", data: "next", sequence: 7 });
    expect(host.drawn.join("")).toBe("snapshot;newnext");
  });

  it("keeps the size it asks for within the host's limits", async () => {
    const { host } = opened();
    await host.answer();
    host.resizeTo({ cols: 80, rows: 900 });
    expect(host.calls.filter((call) => call.startsWith("resize "))).toEqual(["resize 500x40", "resize 80x200"]);
  });

  it("says once that the shell has exited, and replaces it for the next command", async () => {
    const { host, session } = opened();
    await host.answer();
    host.emit({ _tag: "Exited", exitCode: 2 });
    host.emit({ _tag: "Exited", exitCode: 2 });
    expect(host.heard.filter((event) => event.startsWith("exit"))).toEqual(["exit 2"]);
    session.run("again\r");
    await settled();
    expect(host.calls).toContain("close");
    expect(host.heard).toContain("new shell");
    session.attach(host.shell, host.surface);
    await host.answer();
    expect(writes(host.calls)).toEqual(["write again\r"]);
  });

  it("restarts a shell found already exited once for a waiting command, then drops it", async () => {
    const { host, session } = opened();
    session.run("make\r");
    await host.answer({ exitCode: 0, isRunning: false });
    expect(host.calls.filter((call) => call === "close")).toEqual(["close"]);
    session.attach(host.shell, host.surface);
    await host.answer({ exitCode: 0, isRunning: false });
    expect(host.calls.filter((call) => call === "close")).toEqual(["close"]);
    expect(writes(host.calls)).toEqual([]);
  });

  it("opens again for the next command after it could not open", async () => {
    const { host, session } = opened();
    await host.refuse("no folder");
    expect(host.heard).toContain("error Error: no folder");
    session.run("ls\r");
    expect(host.heard.slice(-2)).toEqual(["error null", "new shell"]);
    session.attach(host.shell, host.surface);
    await host.answer();
    expect(writes(host.calls)).toEqual(["write ls\r"]);
  });

  it("gives its text to attach only once it has opened", async () => {
    const { host, session } = opened();
    await expect(session.snapshot()).rejects.toThrow("Wait for the terminal to open");
    await host.answer({ output: "$ done" });
    await expect(session.snapshot()).resolves.toEqual({ cwd: "/work", text: "$ done" });
  });

  it("hears nothing more once detached", async () => {
    const { detach, host } = opened();
    detach();
    await host.answer({ output: "ignored" });
    host.emit({ _tag: "Exited", exitCode: 1 });
    expect(host.drawn).toEqual([]);
    expect(host.heard).toEqual([]);
    expect(host.calls).toEqual(["open", "stop typing", "unsubscribe", "dispose"]);
  });

  it("lets go of typing, frames, size and emulator when an open shell is detached", async () => {
    const { detach, host } = opened();
    await host.answer();
    detach();
    expect(host.calls.slice(-4)).toEqual(["stop watching size", "stop typing", "unsubscribe", "dispose"]);
  });
});
