import { type MissionDetail, MissionId, ThreadId } from "@outlore/contracts";
import { isValidElement, type ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { newQuestSlotsOf } from "../../src/conversation/newQuestSlots";
import type { ServiceClient } from "../../src/foundation/client";

type Given = Parameters<typeof newQuestSlotsOf>[0];

const onPreset = vi.fn(() => Promise.resolve());

const given = ({
  canTakeTurns = true,
  hasSidebar = true,
  isTerminalOpen = false,
  parentId = null as ThreadId | null,
  ritual = null as object | null,
} = {}): Given => ({
  canTakeTurns,
  client: {} as ServiceClient,
  conversation: {
    entries: [],
    presetChoice: { backups: [], onPreset },
    terminal: { panel: isTerminalOpen ? "a terminal" : null },
  } as unknown as Given["conversation"],
  detail: {
    messages: [],
    mission: { id: MissionId.make("new"), ritual },
    thread: { accountId: null, effort: "default", harness: "claude", model: "claude-sonnet-5-5", parentId },
  } as unknown as MissionDetail,
  hasSidebar,
  onOpenMission: () => {},
});

/** The props of the choices a slot holds, which sit inside its room. */
const choicesPropsOf = (room: ReactNode) => {
  if (!isValidElement<{ children: ReactNode }>(room) || !isValidElement(room.props.children))
    throw new Error("no room");
  return room.props.children.props as {
    onChoose: (card: { name: string; tier: object }) => void;
  };
};

describe("newQuestSlotsOf", () => {
  it.each([
    ["a Ritual", { ritual: {} }],
    ["an errand", { parentId: ThreadId.make("parent") }],
    ["a thread that takes no turns", { canTakeTurns: false }],
    ["an open terminal", { isTerminalOpen: true }],
  ])("leaves the conversation in place for %s", (_case, change) => {
    expect(newQuestSlotsOf(given(change))).toBeNull();
  });

  it("puts the choices under the message box beside a sidebar, and over it on a narrow window", () => {
    expect(newQuestSlotsOf(given())?.below).toBeDefined();
    const narrow = newQuestSlotsOf(given({ hasSidebar: false }));
    expect(narrow).not.toBeNull();
    expect(narrow?.below).toBeUndefined();
  });

  it("hands a chosen card's runner and backups to the thread", () => {
    const backups = [{ accountId: null, effort: "default", harness: "codex", model: "gpt-5.5" }];
    const runner = { accountId: null, effort: "high", harness: "claude", model: "claude-opus-5-5" };
    choicesPropsOf(newQuestSlotsOf(given())?.below).onChoose({ name: "Heavy", tier: { ...runner, backups } });
    expect(onPreset).toHaveBeenCalledWith({ backups, name: "Heavy", runner });
  });
});
