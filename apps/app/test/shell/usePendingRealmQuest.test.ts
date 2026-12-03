import { RealmId } from "@outlore/contracts";
import { describe, expect, it } from "vitest";
import { pendingQuestStepOf } from "../../src/shell/usePendingRealmQuest";

const work = RealmId.make("work");
const home = RealmId.make("home");

describe("deciding what a commit does with a quest of another Realm", () => {
  it("waits in the commit that switches to the quest's Realm, which the restored location would overwrite", () => {
    expect(pendingQuestStepOf(work, work, true)).toBe("wait");
  });

  it("opens the quest in the commit after the switch", () => {
    expect(pendingQuestStepOf(work, work, false)).toBe("open");
  });

  it("waits while the Realm on show is not yet the quest's", () => {
    expect(pendingQuestStepOf(work, home, false)).toBe("wait");
  });

  it("gives the quest up when the switch goes to another Realm", () => {
    expect(pendingQuestStepOf(work, home, true)).toBe("drop");
  });
});
