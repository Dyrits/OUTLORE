import type { Question } from "@outlore/contracts";
import { describe, expect, it } from "vitest";
import type { Step } from "../../src/conversation/entries";
import { callTextOf, changeCountsOf, touchedFilesOf } from "../../src/conversation/stepLabels";
import { clockOf } from "../../src/foundation/formatting";

describe("describing a reported tool call", () => {
  it("reads its summary, target and time as the line shows them", () => {
    expect(callTextOf({ at: 1000, detail: "entries.ts", id: "read", summary: "Read a file" }, 1000)).toBe(
      `Read a file entries.ts · ${clockOf(1000)}`,
    );
  });

  it("omits an empty target without an extra separator", () => {
    expect(callTextOf({ at: 1000, detail: "", id: "read", summary: "Read a file" }, 1000)).toBe(
      `Read a file · ${clockOf(1000)}`,
    );
  });
});

describe("counting a modified file's changed lines", () => {
  it("writes the added and removed counts with a plus and a minus sign", () => {
    expect(changeCountsOf({ added: 3, removed: 1 })).toEqual({ added: "+3", removed: "\u22121" });
  });

  it("writes no counts when the host could not know them", () => {
    expect(changeCountsOf({ added: null, removed: null })).toBeNull();
  });
});

describe("summing up what a turn's steps touched", () => {
  const call = (id: string, summary: string, detail: string, isChange = false): Step => ({
    _tag: "Call",
    activity: { at: 0, detail, id, summary, ...(isChange ? { change: { added: 1, removed: 0 } } : {}) },
    at: 0,
    id,
  });

  it("counts each file once, read and changed apart", () => {
    const steps = [
      call("1", "Read a file", "cart.ts"),
      call("2", "Read a file", "cart.ts"),
      call("3", "Read a file", "total.ts"),
      call("4", "Change a file", "cart.ts", true),
      call("5", "Run the tests", "bun test"),
    ];
    expect(touchedFilesOf(steps)).toBe("read 2 files, changed 1 file");
  });

  const action = (id: string, details: string, source: "Harness" | "Thread" = "Harness"): Step => ({
    _tag: "Action",
    at: 0,
    id,
    question: { details, source } as Question,
  });

  it("counts the files of actions that asked, with the file of a call counted once across both", () => {
    const steps = [
      call("1", "Change a file", "/work/a.ts", true),
      action("2", "Edit /work/a.ts"),
      action("3", 'Write /work/b.ts\n{"file_path":"/work/b.ts"}'),
      action("4", "Edit /work/c.ts, /work/d.ts"),
      action("5", "Read /elsewhere/e.ts"),
    ];
    expect(touchedFilesOf(steps)).toBe("read 1 file, changed 4 files");
  });

  it("leaves out an action that is not a file tool's", () => {
    expect(touchedFilesOf([action("1", "git push origin main"), action("2", "Edit /x", "Thread")])).toBe("");
  });

  it("counts a long path once when its call cut it and its action names it whole", () => {
    const long = `/work/${"deep/".repeat(30)}a.ts`;
    const steps = [call("1", "Change a file", `${long.slice(0, 120)}…`, true), action("2", `Edit ${long}`)];
    expect(touchedFilesOf(steps)).toBe("changed 1 file");
  });

  it("counts a file once when it is named whole and from the workspace", () => {
    expect(touchedFilesOf([action("1", "Edit /work/a.ts, a.ts")])).toBe("changed 1 file");
    expect(touchedFilesOf([action("1", "Edit /work/a.ts, b.ts")])).toBe("changed 2 files");
  });

  it("says nothing when no file was read or changed", () => {
    expect(touchedFilesOf([call("1", "Run a command", "ls")])).toBe("");
  });
});
