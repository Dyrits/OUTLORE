import type { RealmDeletePreview } from "@outlore/contracts";
import { describe, expect, it } from "vitest";
import { RequestFailed } from "../../src/foundation/client";
import { confirmRealmDeletion, startRealmDeletion } from "../../src/settings/realmDeletion";

const counted = (questCount: number) => ({
  borderlandsMessageCount: 0,
  loreCount: 0,
  outpostCount: 0,
  questCount,
});

const hostHolding = (questCount: number) => {
  const deletions: string[] = [];
  return {
    deletions,
    preview: () => Promise.resolve(counted(questCount)),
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
    expect(await startRealmDeletion(host)).toEqual({ counts: counted(2), notice: null });
    expect(host.deletions).toEqual([]);
  });

  it("answers the new warning when a Realm that looked empty gained content before it was deleted", async () => {
    const reads = [counted(0), counted(1)];
    const host = {
      preview: () => Promise.resolve(reads.shift() ?? counted(1)),
      remove: () => Promise.reject(new RequestFailed({ kind: "StaleVersion", message: "Review the warning again." })),
    };
    expect(await startRealmDeletion(host)).toEqual({ counts: counted(1), notice: "Review the warning again." });
  });
});

const hostRefusing = (refusal: Error) => {
  const asked: string[] = [];
  return {
    asked,
    preview: () => {
      asked.push("preview");
      return Promise.resolve(counted(3));
    },
    remove: () => {
      asked.push("remove");
      return Promise.reject(refusal);
    },
  };
};

describe("confirming a Realm's deletion", () => {
  it("answers nothing more to review once the Realm is deleted with the confirmed counts", async () => {
    const host = hostHolding(2);
    expect(await confirmRealmDeletion(host, counted(2))).toBeNull();
    expect(host.deletions).toEqual(["removed 2"]);
  });

  it("answers fresh counts and the refusal, without deleting again, when the Realm changed since the warning", async () => {
    const host = hostRefusing(new RequestFailed({ kind: "StaleVersion", message: "Review the warning again." }));
    expect(await confirmRealmDeletion(host, counted(2))).toEqual({
      counts: counted(3),
      notice: "Review the warning again.",
    });
    expect(host.asked).toEqual(["remove", "preview"]);
  });

  it("leaves nothing to confirm when the counts cannot be read again", async () => {
    const host = {
      preview: () => Promise.reject(new Error("The link dropped.")),
      remove: () => Promise.reject(new RequestFailed({ kind: "StaleVersion", message: "Review the warning again." })),
    };
    expect(await confirmRealmDeletion(host, counted(2))).toEqual({
      counts: null,
      notice: "Review the warning again. What it holds now could not be read: The link dropped.",
    });
  });

  it("passes any other refusal on without reading the counts again", async () => {
    const host = hostRefusing(
      new RequestFailed({ kind: "InvalidInput", message: "The last Realm cannot be deleted." }),
    );
    await expect(confirmRealmDeletion(host, counted(2))).rejects.toThrow("The last Realm cannot be deleted.");
    expect(host.asked).toEqual(["remove"]);
  });
});
