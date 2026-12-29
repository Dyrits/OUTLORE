import { describe, expect, it } from "vitest";
import { isRenameSettled } from "../../src/outposts/useRenameOutpost";

describe("when the Rename outpost dialog closes", () => {
  it("closes once the name is taken or was never changed, and stays for anything else", () => {
    expect(isRenameSettled("Renamed")).toBe(true);
    expect(isRenameSettled("Unchanged")).toBe(true);
    for (const outcome of ["Duplicate", "Failed", "Skipped"] as const) expect(isRenameSettled(outcome)).toBe(false);
  });
});
