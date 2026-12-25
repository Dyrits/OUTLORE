import { act, createElement } from "react";
import { describe, expect, it, vi } from "vitest";
import { ThemeProvider } from "../../../src/foundation/theme";
import { QuickOpenModal } from "../../../src/shell/quickOpen";
import type { QuickOpenQuestItem } from "../../../src/shell/quickOpen/quickOpenEntries";
import { fieldOf, mount } from "../../fixtures/mountedScreen";
import { type PageElement, propsOf, type StandInPage, typeInto } from "../../fixtures/standInPage";

const questOf = (title: string, state: QuickOpenQuestItem["state"] = "Resting"): QuickOpenQuestItem => ({
  id: title,
  outpostName: null,
  realmId: "home",
  realmName: "Home",
  state,
  title,
});

const onSelect = vi.fn();

const windowOf = (quests: readonly QuickOpenQuestItem[], recentQuestIds: readonly string[]) =>
  createElement(QuickOpenModal, {
    currentRealmId: "home",
    isVisible: true,
    onClose: () => {},
    onSelect,
    otherHostRealms: [],
    outposts: [],
    quests,
    recentQuestIds,
  });

const show = (page: StandInPage, quests: readonly QuickOpenQuestItem[], recentQuestIds: readonly string[]) =>
  act(() => page.render(createElement(ThemeProvider, null, windowOf(quests, recentQuestIds))));

const rows = (page: StandInPage) => page.select((element) => "onClick" in propsOf(element));
const rowOf = (page: StandInPage, start: string): PageElement => {
  const found = rows(page).find((row) => row.getAttribute("aria-label")?.startsWith(start));
  if (found === undefined) throw new Error(`No row starts with ${start}.`);
  return found;
};
const searchLabel = "Search quests, errands, Outposts, Realms, and actions";

/** The title of the row Enter opens, which is the highlighted one. */
const highlighted = (page: StandInPage): string | undefined => {
  const field = fieldOf(page, searchLabel);
  const { onKeyDown } = propsOf(field);
  onSelect.mockClear();
  act(() => {
    if (typeof onKeyDown === "function")
      onKeyDown({
        currentTarget: field,
        isDefaultPrevented: () => false,
        isPropagationStopped: () => false,
        key: "Enter",
        nativeEvent: {},
        preventDefault: () => {},
        stopPropagation: () => {},
        target: field,
      });
  });
  return onSelect.mock.calls[0]?.[0].title;
};

/** Puts the highlight on a row, as the keyboard's focus landing there does. */
const focus = (row: PageElement) => {
  const { onFocus } = propsOf(row);
  act(() => {
    if (typeof onFocus === "function") onFocus({ nativeEvent: { target: row }, target: row });
  });
};

describe("Quick open while its empty field's list changes", () => {
  it("keeps a quest's row, not a new one, when it starts needing the owner", async () => {
    const page = await mount(windowOf([questOf("Atlas")], ["Atlas"]));
    const row = rowOf(page, "Atlas");

    await show(page, [questOf("Atlas", "Attention")], ["Atlas"]);

    expect(rowOf(page, "Atlas")).toBe(row);
  });

  it("stays on an action when the list above it gets shorter", async () => {
    const page = await mount(windowOf([questOf("Atlas", "Attention")], []));
    focus(
      rows(page)
        .filter((row) => row.getAttribute("aria-label") !== null)
        .at(-1) as PageElement,
    );
    expect(highlighted(page)).toBe("Open the Workshop");

    await show(page, [questOf("Atlas")], []);

    expect(highlighted(page)).toBe("Open the Workshop");
  });

  it("holds the highlight when the field holds only blanks", async () => {
    const page = await mount(windowOf([questOf("Atlas")], ["Atlas"]));
    typeInto(fieldOf(page, searchLabel), "  ");
    focus(rowOf(page, "Atlas"));
    expect(highlighted(page)).toBe("Atlas");

    await show(page, [questOf("Atlas"), questOf("Borealis", "Attention")], ["Atlas"]);

    expect(highlighted(page)).toBe("Atlas");
  });
});
