import { describe, expect, it } from "@effect/vitest";
import { scopeLabelOf } from "../../src/lore/lore.ts";
import { loreInstructions } from "../../src/lore/loreContext.ts";
import { scopeHelp } from "../../src/work/threadTools.ts";

describe("naming lore scopes", () => {
  it("uses the glossary for the owner and explains the tool scope values to threads", () => {
    const row = {
      isTopThread: false,
      missionTitle: "Release",
      realmName: "Work",
      threadTitle: "Tests",
      workspaceName: "Studio",
    };
    expect(scopeLabelOf({ ...row, scope: "Thread" })).toBe('Errand "Tests"');
    expect(scopeLabelOf({ ...row, isTopThread: true, scope: "Thread" })).toBe('Quest "Release"');
    expect(scopeLabelOf({ ...row, scope: "Workspace" })).toBe("Outpost Studio");
    expect(scopeLabelOf({ ...row, scope: "Realm" })).toBe("Realm Work");
    expect(scopeLabelOf({ ...row, scope: "Global" })).toBe("Global");
    expect(loreInstructions).toContain("realm (the Realm, and every quest in its outposts");
    expect(loreInstructions).toContain("workspace (the outpost, with or without a folder");
    expect(loreInstructions).toContain("mission (the quest");
    expect(loreInstructions).toContain("thread (the errand");
  });

  it("names the glossary's terms in the tool scope help and says where a top thread's lore is searched", () => {
    expect(scopeHelp).toContain("workspace: the outpost, with or without a folder, and all its quests");
    expect(scopeHelp).toContain("realm: the Realm, and every quest in its outposts and in the Borderlands");
    expect(scopeHelp).toContain("mission: the quest and all its threads");
    expect(scopeHelp).toContain("searching with thread leaves it out: search it with mission");
    expect(scopeHelp).not.toContain("every thread in this folder");
    expect(scopeHelp).not.toContain("every thread of this mission");
  });
});
