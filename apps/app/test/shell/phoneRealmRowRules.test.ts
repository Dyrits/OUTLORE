import { describe, expect, it } from "vitest";
import { realmRowNoteOf, realmStateOf } from "../../src/shell/phoneRealmRowRules";

describe("the line under the Realm on show", () => {
  it("names its host, and adds that another Realm needs the owner", () => {
    expect(realmRowNoteOf({ hostName: "Studio", isAsked: false, isUnreachable: false })).toBe("on Studio");
    expect(realmRowNoteOf({ hostName: "Studio", isAsked: true, isUnreachable: false })).toBe(
      "on Studio · another Realm needs you",
    );
  });

  it("says the host cannot be reached", () => {
    const note = realmRowNoteOf({ hostName: "Studio", isAsked: false, isUnreachable: true });
    expect(note).not.toBe("on Studio");
    expect(note).toContain("Studio");
  });
});

describe("what a Realm's row in the sheet says under its name", () => {
  const entry = { hasAttention: false, isReachable: true, key: "studio:iskios" };

  it("says nothing of another Realm with nothing to tell", () => {
    expect(realmStateOf(entry, "studio:other")).toEqual([]);
  });

  it("gives the host, the Realm on show, what needs the owner and what cannot be reached", () => {
    expect(
      realmStateOf({ ...entry, hasAttention: true, hostName: "Studio", isReachable: false }, "studio:iskios"),
    ).toEqual(["Studio", "Shown now", "Needs you", "Unreachable"]);
  });
});
