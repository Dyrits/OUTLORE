import { MissionId } from "@outlore/contracts";
import { act, createElement } from "react";
import { describe, expect, it } from "vitest";
import { RenameQuestForm } from "../../src/quests/renameQuestDialog";
import { connectHeldHost } from "../fixtures/heldHost";
import { buttonOf, fieldOf, mount, pressTwice, shows } from "../fixtures/mountedScreen";
import { press, propsOf, typeInto } from "../fixtures/standInPage";

// Rename quest, from a heading's menu (CHG-1075).

const form = async () => {
  const host = await connectHeldHost();
  let closed = 0;
  const onClose = () => {
    closed += 1;
  };
  const page = await mount(
    createElement(RenameQuestForm, {
      client: host.client,
      missionId: MissionId.make("quest"),
      onClose,
      title: "Old name",
    }),
  );
  return { closed: () => closed, host, page };
};

describe("renaming a quest from its menu", () => {
  it("sends the title once however fast Save is pressed, and stays with the reason on a refusal", async () => {
    const { closed, host, page } = await form();
    pressTwice(page, "Save");
    expect(host.sent()).toEqual(["RenameMission"]);
    await host.refuseAll();
    expect(shows(page, "Not now.")).toBe(true);
    expect(closed()).toBe(0);
  });

  it("sends what was typed, and closes once the host has renamed the quest", async () => {
    const { closed, host, page } = await form();
    typeInto(fieldOf(page, "Quest title"), "New name");
    press(buttonOf(page, "Save"));
    expect(host.requests()).toEqual([{ _tag: "RenameMission", missionId: "quest", title: "New name" }]);
    expect(closed()).toBe(0);
    await host.confirmAll();
    expect(closed()).toBe(1);
  });

  it("saves on Enter, and Cancel sends nothing", async () => {
    const entered = await form();
    const field = fieldOf(entered.page, "Quest title");
    const { onKeyDown } = propsOf(field);
    act(() => {
      if (typeof onKeyDown === "function")
        onKeyDown({
          // React native web asks this of the event before it takes the key.
          isDefaultPrevented: () => false,
          key: "Enter",
          nativeEvent: {},
          preventDefault: () => {},
          stopPropagation: () => {},
          target: field,
        });
    });
    expect(entered.host.sent()).toEqual(["RenameMission"]);
    const cancelled = await form();
    press(buttonOf(cancelled.page, "Cancel"));
    expect(cancelled.host.sent()).toEqual([]);
    expect(cancelled.closed()).toBe(1);
  });
});
