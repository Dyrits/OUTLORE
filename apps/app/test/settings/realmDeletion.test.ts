import { describe, expect, it } from "vitest";
import { startRealmDeletion } from "../../src/settings/realmDeletion";

const hostHolding = (questCount: number) => {
  const deletions: string[] = [];
  return {
    deletions,
    preview: () => Promise.resolve({ loreCount: 0, outpostCount: 0, questCount }),
    remove: () => {
      deletions.push("removed");
      return Promise.resolve(null);
    },
  };
};

describe("starting to delete a Realm", () => {
  it("deletes a Realm that holds nothing at once", async () => {
    const host = hostHolding(0);
    expect(await startRealmDeletion(host)).toBeNull();
    expect(host.deletions).toEqual(["removed"]);
  });

  it("answers the counts to confirm and deletes nothing while the Realm holds anything", async () => {
    const host = hostHolding(2);
    expect(await startRealmDeletion(host)).toEqual({ loreCount: 0, outpostCount: 0, questCount: 2 });
    expect(host.deletions).toEqual([]);
  });
});
