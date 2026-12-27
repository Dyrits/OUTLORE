import type { MissionDetail, ThreadId, ThreadSummary } from "@outlore/contracts";
import { describe, expect, it } from "vitest";
import { questActionsOf } from "../../src/conversation/questActionRules";

// What a thread's heading offers for each kind of thread (CHG-1069; the wide header too from CHG-1073).

const thread = (id: string, parentId: string | null, rest: Partial<ThreadSummary> = {}) =>
  ({ id: id as ThreadId, parentId: parentId as ThreadId | null, state: "Resting", ...rest }) as ThreadSummary;

const detailOf = (mission: Partial<MissionDetail["mission"]> = {}, shown = thread("top", null)) =>
  ({
    mission: { isEmpty: false, ritual: null, state: "Resting", ...mission },
    thread: shown,
    threads: [shown],
  }) as unknown as MissionDetail;

const all = { canStartErrand: true, canStartQuest: true, isBusy: false };
const idsOf = (detail: MissionDetail, given = all) => questActionsOf(detail, given).menu.map((entry) => entry.id);
const ritual = {} as MissionDetail["mission"]["ritual"];

describe("the heading's actions", () => {
  it("gives a quest its rename, its ending, both starts and the answers switch", () => {
    const actions = questActionsOf(detailOf(), all);
    expect(actions.menu.map((entry) => entry.id)).toEqual(["rename", "endQuest", "newQuest", "newErrand", "answers"]);
    expect(actions.menu[1]?.label).toBe("Archive quest");
    expect(actions.menu.at(-1)?.isChecked).toBe(true);
    expect(actions.isDone).toBe(false);
  });

  it("deletes an empty quest instead of archiving it, and marks a fulfilled one as done", () => {
    expect(questActionsOf(detailOf({ isEmpty: true }), all).menu[1]?.label).toBe("Delete quest");
    expect(questActionsOf(detailOf({ state: "Fulfilled" }), all).isDone).toBe(true);
  });

  it("holds back a quest's ending while another is under way", () => {
    expect(idsOf(detailOf(), { ...all, isBusy: true })).toEqual(["rename", "newQuest", "newErrand", "answers"]);
  });

  it("ends an errand by itself and offers no quest's switch", () => {
    const actions = questActionsOf(detailOf({}, thread("errand", "top", { state: "Fulfilled" })), {
      ...all,
      canStartQuest: false,
    });
    expect(actions.menu.map((entry) => entry.label)).toEqual(["Archive errand", "New errand"]);
    expect(actions.isDone).toBe(true);
    expect(actions.isOwnQuest).toBe(false);
  });

  it("offers nothing to end on an archived errand, an archived quest or a Ritual", () => {
    const none = { canStartErrand: false, canStartQuest: false, isBusy: false };
    for (const detail of [detailOf({}, thread("errand", "top", { isArchived: true })), detailOf({ ritual })]) {
      expect(questActionsOf(detail, none)).toEqual({ isDone: null, isOwnQuest: false, menu: [] });
    }
    expect(questActionsOf(detailOf({ state: "Archived" }), none)).toEqual({
      isDone: null,
      isOwnQuest: false,
      menu: [{ id: "rename", label: "Rename quest" }],
    });
  });
});
