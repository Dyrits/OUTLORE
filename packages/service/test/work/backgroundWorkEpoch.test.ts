import { describe, expect, it } from "vitest";
import { makeBackgroundWork } from "../../src/command/backgroundWork.ts";

const task = { command: "sleep 60", description: "wait", id: "t1", kind: "command", output: null } as const;

describe("background work epochs", () => {
  it("ignores a turn's update after the harness changed away and back (A, B, A)", () => {
    const registry = makeBackgroundWork();
    const epoch = registry.epochOf("thread");
    expect(registry.set("thread", [task], 1, epoch).hasTasks).toBe(true);
    // The owner moves the thread to B, then back to A: each change clears and starts a new epoch.
    registry.clear("thread");
    registry.clear("thread");
    // The turn begun on the first A still reports, but its harness is gone.
    expect(registry.set("thread", [task], 2, epoch).hasTasks).toBe(false);
    expect(registry.has("thread")).toBe(false);
    // A turn begun after the changes reports normally.
    expect(registry.set("thread", [task], 3, registry.epochOf("thread")).hasTasks).toBe(true);
  });

  it("accepts updates that carry no epoch", () => {
    const registry = makeBackgroundWork();
    registry.clear("thread");
    expect(registry.set("thread", [task], 1).hasTasks).toBe(true);
  });
});
