import { RealmId } from "@outlore/contracts";
import { describe, expect, it } from "vitest";
import {
  isEmptyRealmPreview,
  movedRealmIdsOf,
  realmDeleteConfirmLabelOf,
  realmDeleteWarningOf,
} from "../../src/settings/realmSettingsRules";

const first = RealmId.make("first");
const second = RealmId.make("second");
const third = RealmId.make("third");

describe("reordering the Realm list", () => {
  it("moves a Realm to the place it is given", () => {
    expect(movedRealmIdsOf([first, second, third], 1, 0)).toEqual([second, first, third]);
    expect(movedRealmIdsOf([first, second, third], 0, 2)).toEqual([second, third, first]);
  });

  it("keeps the order when either place is outside the list", () => {
    expect(movedRealmIdsOf([first, second, third], 0, -1)).toEqual([first, second, third]);
    expect(movedRealmIdsOf([first, second, third], 2, 3)).toEqual([first, second, third]);
    expect(movedRealmIdsOf([first, second], 4, 0)).toEqual([first, second]);
  });
});

describe("warning before deleting a Realm", () => {
  it("tells an empty Realm from one that holds anything", () => {
    expect(isEmptyRealmPreview({ borderlandsMessageCount: 0, loreCount: 0, outpostCount: 0, questCount: 0 })).toBe(
      true,
    );
    expect(isEmptyRealmPreview({ borderlandsMessageCount: 0, loreCount: 1, outpostCount: 0, questCount: 0 })).toBe(
      false,
    );
    expect(isEmptyRealmPreview({ borderlandsMessageCount: 1, loreCount: 0, outpostCount: 0, questCount: 0 })).toBe(
      false,
    );
  });

  it("says the exact counts and what happens to them", () => {
    const warning = realmDeleteWarningOf(
      { borderlandsMessageCount: 0, loreCount: 3, outpostCount: 2, questCount: 5 },
      "Pro",
    );
    expect(warning).toContain('"Pro" holds 2 Outposts, 5 quests, 3 lore entries');
    expect(warning).toContain("Rituals and archived ones included");
    expect(warning).toContain("archives the Realm whole");
    expect(warning).toContain("second step");
  });

  it("names one thing without a plural", () => {
    const warning = realmDeleteWarningOf(
      { borderlandsMessageCount: 1, loreCount: 1, outpostCount: 1, questCount: 1 },
      "One",
    );
    expect(warning).toContain("1 Outpost, 1 quest, 1 lore entry, 1 Borderlands message");
  });
});

describe("confirming a Realm that was emptied since the warning", () => {
  const empty = { borderlandsMessageCount: 0, loreCount: 0, outpostCount: 0, questCount: 0 };

  it("says the Realm now goes at once, with nothing to restore", () => {
    const warning = realmDeleteWarningOf(empty, "Pro");
    expect(warning).toContain('"Pro" holds nothing now');
    expect(warning).toContain("nothing to restore");
    expect(warning).not.toContain("archive");
  });

  it("offers archiving only for a Realm that holds something", () => {
    expect(realmDeleteConfirmLabelOf(empty)).toBe("Delete");
    expect(realmDeleteConfirmLabelOf({ ...empty, questCount: 1 })).toBe("Delete and archive");
  });
});
