import { RealmId, RequestId, WorkspaceId } from "@outlore/contracts";
import { describe, expect, it } from "vitest";
import { startQuestRequestOf } from "../../src/shell/startQuestRequest";

const realmId = RealmId.make("work");
const requestId = RequestId.make("request-1");

describe("asking for a new empty quest", () => {
  it("places a Borderlands quest in the active Realm", () => {
    expect(startQuestRequestOf(null, realmId, requestId)).toEqual({
      _tag: "StartEmptyQuest",
      outpostId: null,
      realmId,
      requestId,
    });
  });

  it("leaves an Outpost quest's Realm to its Outpost", () => {
    const outpostId = WorkspaceId.make("outpost");

    expect(startQuestRequestOf(outpostId, realmId, requestId)).toEqual({
      _tag: "StartEmptyQuest",
      outpostId,
      requestId,
    });
  });
});
