import { MissionId } from "@outlore/contracts";
import { act, createElement, type ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { ThemeProvider } from "../../src/foundation/theme";
import { RenameQuestDialog } from "../../src/quests/renameQuestDialog";
import { connectHeldHost } from "../fixtures/heldHost";
import { buttonOf, fieldOf, mount, pressTwice, shows } from "../fixtures/mountedScreen";
import { press, propsOf, typeInto } from "../fixtures/standInPage";

// Rename quest, from a heading's menu (CHG-1075).

// The web's Modal draws nothing outside a browser, so the dialog is drawn in place here.
vi.mock("react-native", async (original) => ({
  ...(await original<typeof import("react-native")>()),
  Modal: ({ children }: { readonly children: ReactNode }) => children,
}));

const form = async () => {
  const host = await connectHeldHost();
  let closed = 0;
  const onClose = () => {
    closed += 1;
  };
  const dialogTitled = (title: string) =>
    createElement(RenameQuestDialog, { client: host.client, missionId: MissionId.make("quest"), onClose, title });
  const page = await mount(dialogTitled("Old name"));
  return { closed: () => closed, dialogTitled, host, page };
};

// The backdrop is labelled Cancel too, so the button is told apart by the word written on it.
const cancelButtonOf = (page: Awaited<ReturnType<typeof mount>>) => {
  const found = page.select((element) => "onClick" in propsOf(element) && element.textContent === "Cancel")[0];
  if (found === undefined) throw new Error("No button reads Cancel.");
  return found;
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
    press(cancelButtonOf(cancelled.page));
    expect(cancelled.host.sent()).toEqual([]);
    expect(cancelled.closed()).toBe(1);
  });

  it("cannot be dismissed while the name is on its way, and can once it is refused", async () => {
    const { closed, host, page } = await form();
    const dismissals = () => page.select((element) => element.getAttribute("data-testid") === "backdrop");
    press(buttonOf(page, "Save"));
    for (const backdrop of dismissals()) press(backdrop);
    press(cancelButtonOf(page));
    expect(closed()).toBe(0);
    await host.refuseAll();
    expect(shows(page, "Not now.")).toBe(true);
    for (const backdrop of dismissals()) press(backdrop);
    expect(closed()).toBeGreaterThan(0);
  });

  it("drops what was being typed when the quest is renamed elsewhere", async () => {
    const { dialogTitled, host, page } = await form();
    typeInto(fieldOf(page, "Quest title"), "My draft");
    await act(async () => {
      page.render(createElement(ThemeProvider, null, dialogTitled("Renamed elsewhere")));
    });
    press(buttonOf(page, "Save"));
    expect(host.requests()).toEqual([{ _tag: "RenameMission", missionId: "quest", title: "Renamed elsewhere" }]);
  });
});
