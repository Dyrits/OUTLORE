import { RealmId, ThreadId, WorkspaceId } from "@outlore/contracts";
import { describe, expect, it } from "vitest";
import { composerAfterSaveOf, loreListRequestOf, loreSaveRequestOf } from "../../src/lore/loreRequests";

const forge = RealmId.make("forge");
const filters = { realmId: forge, scope: null, state: null, threadId: null, workspaceId: null };

describe("asking for the lore to list", () => {
  it("asks all lore of the active Realm only", () => {
    expect(loreListRequestOf(filters)).toEqual({ _tag: "ListIntel", ...filters });
  });

  it("leaves a thread's lore to the thread's own scope, whatever Realm is active", () => {
    expect(loreListRequestOf({ ...filters, threadId: ThreadId.make("thread") })).not.toHaveProperty("realmId");
  });

  it("leaves an Outpost's lore to that Outpost, whatever Realm is active", () => {
    expect(loreListRequestOf({ ...filters, workspaceId: WorkspaceId.make("outpost") })).not.toHaveProperty("realmId");
  });
});

describe("asking to save the lore the owner wrote", () => {
  const draft = { kind: "Fact", realmId: forge, text: "The forge closes at six." } as const;
  let issued = 0;
  const newId = () => `request-${++issued}`;

  it("repeats an unanswered save under its own identifier", () => {
    const first = loreSaveRequestOf(null, draft, newId);
    expect(loreSaveRequestOf(first, draft, newId)).toBe(first);
  });

  it("names a save of other words, kind, or Realm anew", () => {
    const first = loreSaveRequestOf(null, draft, newId);
    for (const change of [{ text: "Other words." }, { kind: "Rule" as const }, { realmId: RealmId.make("den") }]) {
      expect(loreSaveRequestOf(first, { ...draft, ...change }, newId).requestId).not.toBe(first.requestId);
    }
  });
});

describe("closing the composer when a save is confirmed", () => {
  it("closes the composer that made the save", () => {
    expect(composerAfterSaveOf(3, 3)).toBeNull();
  });

  it("leaves a composer opened since the save alone, so a late answer does not discard its draft", () => {
    expect(composerAfterSaveOf(4, 3)).toBe(4);
  });

  it("leaves a closed composer closed", () => {
    expect(composerAfterSaveOf(null, 3)).toBeNull();
  });
});
