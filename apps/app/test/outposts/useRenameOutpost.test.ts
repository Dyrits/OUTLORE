import { describe, expect, it } from "vitest";
import { isRenameSettled, renameStopOf } from "../../src/outposts/useRenameOutpost";

describe("when the Rename outpost dialog closes", () => {
  it("closes once the name is taken or was never changed, and stays for anything else", () => {
    expect(isRenameSettled("Renamed")).toBe(true);
    expect(isRenameSettled("Unchanged")).toBe(true);
    for (const outcome of ["Duplicate", "Failed", "Skipped"] as const) expect(isRenameSettled(outcome)).toBe(false);
  });
});

describe("when a rename goes no further", () => {
  it("skips anything while one is on its way, the old name included", () => {
    expect(renameStopOf("storefront", "storefront", true)).toBe("Skipped");
    expect(renameStopOf("shop", "storefront", true)).toBe("Skipped");
  });

  it("skips an empty name, settles an unchanged one, and lets a new one through", () => {
    expect(renameStopOf("", "storefront", false)).toBe("Skipped");
    expect(renameStopOf("storefront", "storefront", false)).toBe("Unchanged");
    expect(renameStopOf("shop", "storefront", false)).toBeNull();
  });
});
