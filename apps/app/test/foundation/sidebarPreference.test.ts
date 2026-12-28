import { afterEach, describe, expect, it, vi } from "vitest";

// What the browser keeps of the sidebar's mode and pin, and what a reload reads back.

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

const stored = new Map<string, string>();
const load = async () => {
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => stored.set(key, value),
  });
  vi.resetModules();
  return import("../../src/foundation/sidebarPreference");
};

describe("the sidebar's kept choice", () => {
  it("keeps the sidebar pinned on a new device after the owner chooses a mode", async () => {
    stored.clear();
    (await load()).chooseSidebarMode("overlay");
    await load();
    expect(stored.get("outlore:sidebar-pinned")).toBe("true");
  });

  it("keeps it floating where an earlier version had kept a mode and no pin", async () => {
    stored.clear();
    stored.set("outlore:sidebar-mode", "overlay");
    (await load()).chooseSidebarMode("overlay");
    expect(stored.get("outlore:sidebar-pinned")).toBe("false");
  });
});
