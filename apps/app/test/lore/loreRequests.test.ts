import { RealmId, ThreadId, WorkspaceId } from "@outlore/contracts";
import { describe, expect, it } from "vitest";
import { loreListRequestOf } from "../../src/lore/loreRequests";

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
