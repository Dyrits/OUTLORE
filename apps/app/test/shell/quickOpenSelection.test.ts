import { describe, expect, it } from "vitest";
import type { QuickOpenEntry } from "../../src/shell/quickOpen/quickOpenEntries";
import { commandOfEntry, commandOfSplitEntry } from "../../src/shell/quickOpen/quickOpenSelection";

const questEntry = (overrides: Partial<Extract<QuickOpenEntry, { _tag: "Quest" }>>): QuickOpenEntry => ({
  _tag: "Quest",
  id: "quest:m-1",
  isCurrentRealm: true,
  questId: "m-1",
  realmId: "realm-personal",
  section: "current",
  subtitle: "Borderlands",
  title: "Atlas migration",
  topThreadId: "t-1",
  ...overrides,
});

describe("mapping a chosen Quick open row to what the app does", () => {
  it("opens a quest of the current Realm with its top thread, and switches Realm first for another Realm's quest", () => {
    expect(commandOfEntry(questEntry({}), false)).toEqual({
      kind: "openQuest",
      missionId: "m-1",
      topThreadId: "t-1",
    });
    expect(
      commandOfEntry(questEntry({ isCurrentRealm: false, realmId: "realm-work", section: "otherRealms" }), false),
    ).toEqual({ kind: "switchToRealmQuest", missionId: "m-1", realmId: "realm-work", topThreadId: "t-1" });
  });

  it("opens an errand of a quest", () => {
    const entry: QuickOpenEntry = {
      _tag: "Errand",
      id: "errand:e-1",
      missionId: "m-1",
      section: "current",
      state: "Attention",
      subtitle: "Garden · Quest m-1",
      threadId: "e-1",
      title: "Draft the changelog",
    };
    expect(commandOfEntry(entry, false)).toEqual({ kind: "openErrand", missionId: "m-1", threadId: "e-1" });
  });

  it("splits an errand open beside the pane in use, and opens a quest as Enter does", () => {
    const errand: QuickOpenEntry = {
      _tag: "Errand",
      id: "errand:e-1",
      missionId: "m-1",
      section: "current",
      state: "Attention",
      subtitle: "Garden · Quest m-1",
      threadId: "e-1",
      title: "Draft the changelog",
    };
    expect(commandOfSplitEntry(errand, false)).toEqual({ kind: "splitErrand", missionId: "m-1", threadId: "e-1" });
    expect(commandOfSplitEntry(questEntry({}), false)).toEqual(commandOfEntry(questEntry({}), false));
  });

  it("starts a quest in an Outpost while choosing one, and opens the Outpost's channel otherwise", () => {
    const entry: QuickOpenEntry = {
      _tag: "Outpost",
      id: "outpost:w-1",
      outpostId: "w-1",
      realmId: "realm-personal",
      section: "current",
      subtitle: "Outpost",
      title: "Garden",
    };
    expect(commandOfEntry(entry, true)).toEqual({ kind: "startQuestInOutpost", outpostId: "w-1" });
    expect(commandOfEntry(entry, false)).toEqual({ kind: "openChannel", outpostId: "w-1", outpostTitle: "Garden" });
  });

  it("switches host for another host's Realm and runs a chosen action", () => {
    const hostRealm: QuickOpenEntry = {
      _tag: "OtherHostRealm",
      hostId: "host-studio",
      id: "host-realm:host-studio:realm-atlas",
      isReachable: true,
      realmId: "realm-atlas",
      section: "otherHosts",
      subtitle: "Studio Mac",
      title: "Atlas Studio",
    };
    expect(commandOfEntry(hostRealm, false)).toEqual({
      hostId: "host-studio",
      kind: "switchHostRealm",
      realmId: "realm-atlas",
    });
    const action: QuickOpenEntry = {
      _tag: "Action",
      actionId: "open-archive",
      id: "open-archive",
      section: "actions",
      subtitle: null,
      title: "Open the Archive",
    };
    expect(commandOfEntry(action, false)).toEqual({ actionId: "open-archive", kind: "action" });
  });
});
