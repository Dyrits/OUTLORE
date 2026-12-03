import { RealmId } from "@outlore/contracts";
import { describe, expect, it } from "vitest";
import { defaultRealmCard, type RealmCard } from "../../src/realms/realmCards";
import { runDesktopQuickOpen } from "../../src/shell/desktopQuickOpenRunners";
import { quickOpenActions, reopenPaneAction } from "../../src/shell/quickOpen/quickOpenActions";
import type { QuickOpenCommand } from "../../src/shell/quickOpen/quickOpenSelection";

const card = (hostId: string, id: string): RealmCard => ({ ...defaultRealmCard, hostId, id: RealmId.make(id) });

/** Runs one command against a stand-in for the app around the window, and returns what it was asked. */
const asked = (command: QuickOpenCommand): ReadonlyArray<string> => {
  const log: string[] = [];
  runDesktopQuickOpen(command, {
    cards: [card("local", "other"), card("remote", "lab")],
    chooseOutpost: () => log.push("choose outpost"),
    close: () => log.push("close"),
    dispatch: (event) => log.push(`dispatch ${event.type}`),
    hostKey: "local",
    onOpenArchive: () => log.push("archive"),
    onOpenChannel: (listing) => log.push(`channel ${listing.id} ${listing.name}`),
    onOpenChronicle: () => log.push("chronicle"),
    onOpenLore: () => log.push("lore"),
    onOpenMission: (missionId) => log.push(`quest ${missionId}`),
    onOpenThread: (missionId, threadId) => log.push(`errand ${missionId} ${threadId}`),
    onWorkshop: () => log.push("workshop"),
    openInRealm: (missionId, realmId) => log.push(`quest ${missionId} in ${realmId}`),
    recordOpened: (missionId, topThreadId) => log.push(`opened ${missionId} ${topThreadId}`),
    refuse: (reason) => log.push(reason),
    startQuest: (outpostId) => log.push(`start ${outpostId}`),
    switchRealm: (chosen) => log.push(`switch ${chosen.hostId} ${chosen.id}`),
  });
  return log;
};

describe("carrying out a Quick open choice on the desktop", () => {
  it("answers every built-in action, closing the window for all but the Outpost choice", () => {
    const ids = [...quickOpenActions, reopenPaneAction].map((action) => action.id);
    expect(Object.fromEntries(ids.map((actionId) => [actionId, asked({ actionId, kind: "action" })]))).toEqual({
      "new-outpost-quest": ["choose outpost"],
      "new-quest": ["close", "start null"],
      "open-archive": ["close", "archive"],
      "open-chronicle": ["close", "chronicle"],
      "open-lore": ["close", "lore"],
      "open-workshop": ["close", "workshop"],
      "reopen-pane": ["close", "dispatch reopenPane"],
    });
  });

  it("records a quest as opened before opening it", () => {
    expect(asked({ kind: "openQuest", missionId: "a", topThreadId: "top" })).toEqual([
      "close",
      "opened a top",
      "quest a",
    ]);
  });

  it("opens an errand, or splits it beside the pane in use", () => {
    expect(asked({ kind: "openErrand", missionId: "a", threadId: "e" })).toEqual([
      "close",
      "opened a null",
      "errand a e",
    ]);
    expect(asked({ kind: "splitErrand", missionId: "a", threadId: "e" })).toEqual([
      "close",
      "opened a null",
      "dispatch thread",
    ]);
  });

  it("switches to another Realm of the host and holds its quest until the switch settles", () => {
    expect(asked({ kind: "switchToRealmQuest", missionId: "b", realmId: "other", topThreadId: "top" })).toEqual([
      "close",
      "opened b top",
      "switch local other",
      "quest b in other",
    ]);
  });

  it("keeps the window open with a refusal when the Realm's card is gone", () => {
    expect(asked({ hostId: "remote", kind: "switchHostRealm", realmId: "gone" })).toEqual([
      "That Realm is no longer available.",
    ]);
    expect(asked({ kind: "switchToRealmQuest", missionId: "b", realmId: "gone", topThreadId: null })).toEqual([
      "That Realm is no longer available.",
    ]);
  });
});
