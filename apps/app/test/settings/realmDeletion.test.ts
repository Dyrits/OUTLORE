import type { RealmDeletePreview } from "@outlore/contracts";
import { describe, expect, it } from "vitest";
import { startRealmDeletion } from "../../src/settings/realmDeletion";

const hostHolding = (questCount: number) => {
  const deletions: string[] = [];
  return {
    deletions,
    preview: () => Promise.resolve({ loreCount: 0, outpostCount: 0, questCount }),
    remove: (counts: RealmDeletePreview) => {
      deletions.push(`removed ${counts.questCount}`);
      return Promise.resolve(null);
    },
  };
};

describe("starting to delete a Realm", () => {
  it("deletes a Realm that holds nothing at once, naming the counts it saw", async () => {
    const host = hostHolding(0);
    expect(await startRealmDeletion(host)).toBeNull();
    expect(host.deletions).toEqual(["removed 0"]);
  });

  it("answers the counts to confirm and deletes nothing while the Realm holds anything", async () => {
    const host = hostHolding(2);
    expect(await startRealmDeletion(host)).toEqual({ loreCount: 0, outpostCount: 0, questCount: 2 });
    expect(host.deletions).toEqual([]);
  });
});
