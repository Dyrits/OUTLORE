import { describe, expect, it } from "vitest";
import type { QuickOpenQuestItem } from "../../../src/shell/quickOpen/quickOpenEntries";
import { groupQuickOpenEntries, keptIndexOf, rankQuickOpen } from "../../../src/shell/quickOpen/quickOpenRules";

const questOf = (id: string, state: QuickOpenQuestItem["state"], realmId = "realm-personal"): QuickOpenQuestItem => ({
  id,
  outpostName: null,
  realmId,
  realmName: "Personal",
  ...(state === undefined ? {} : { state }),
  title: id,
});

const entriesOf = (quests: readonly QuickOpenQuestItem[], recentQuestIds: readonly string[] = []) =>
  rankQuickOpen({
    currentRealmId: "realm-personal",
    otherHostRealms: [],
    outposts: [],
    query: "",
    quests,
    recentQuestIds,
  });

describe("what the empty field lists first", () => {
  it("lists the Realm's quests that wait or failed, once, under Needs you", () => {
    const quests = [
      questOf("waits", "Attention"),
      questOf("failed", "Failed"),
      questOf("rests", "Resting"),
      // Another Realm's quest needs the owner too, and stays out: this list is about the Realm on show.
      questOf("elsewhere", "Attention", "realm-work"),
    ];
    const [needs, recent] = groupQuickOpenEntries(entriesOf(quests, ["waits", "rests"]));
    expect(needs?.label).toBe("Needs you");
    expect(needs?.entries.map((entry) => entry.title)).toEqual(["waits", "failed"]);
    expect(recent?.entries.map((entry) => entry.title)).toEqual(["rests"]);
  });

  it("lists at most five of them", () => {
    const quests = Array.from({ length: 6 }, (_, index) => questOf(`waiting-${index}`, "Attention"));
    const [needs] = groupQuickOpenEntries(entriesOf(quests));
    expect(needs?.entries).toHaveLength(5);
  });
});

describe("keeping the highlight while the empty field's list changes", () => {
  const rests = questOf("rests", "Resting");
  const before = entriesOf([rests], ["rests"]);
  const after = entriesOf([rests, questOf("waits", "Attention")], ["rests"]);

  it("follows the highlighted quest when another starts needing the owner above it", () => {
    expect(keptIndexOf(before, after, 0)).toBe(1);
  });

  it("follows an action the owner moved to", () => {
    expect(keptIndexOf(before, after, 2)).toBe(3);
  });

  it("stays at the top when the first row was no quest, as before the quests are loaded", () => {
    expect(keptIndexOf(entriesOf([]), after, 0)).toBe(0);
  });

  it("keeps its place when the highlighted row left the list", () => {
    expect(keptIndexOf(after, before, 0)).toBe(0);
  });
});
