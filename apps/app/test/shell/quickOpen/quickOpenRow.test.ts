import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { QuickOpenModal } from "../../../src/shell/quickOpen";
import { quickOpenMarkOf } from "../../../src/shell/quickOpen/quickOpenRowRules";

const noop = () => {};

const markupOf = (isNarrow: boolean) =>
  renderToStaticMarkup(
    createElement(QuickOpenModal, {
      currentRealmId: "realm-personal",
      isNarrow,
      isVisible: true,
      onClose: noop,
      onSelect: noop,
      otherHostRealms: [],
      outposts: [],
      quests: [
        { id: "atlas", outpostName: "Atlas API", realmId: "realm-personal", realmName: "Personal", title: "Atlas" },
      ],
      recentQuestIds: ["atlas"],
    }),
  );

describe("drawing Quick open with and without a keyboard", () => {
  it("names the keys beside the rows of the window", () => {
    const markup = markupOf(false);
    expect(markup).toContain("↵");
    expect(markup).toMatch(/New quest, [^"]*N"/);
  });

  it("names none on the narrow sheet", () => {
    const markup = markupOf(true);
    expect(markup).not.toContain("↵");
    expect(markup).toContain('aria-label="New quest"');
  });
});

describe("the mark before a row", () => {
  const quest = {
    _tag: "Quest",
    id: "quest:atlas",
    isCurrentRealm: true,
    questId: "atlas",
    realmId: "realm-personal",
    section: "recent",
    subtitle: "Atlas API",
    title: "Atlas",
    topThreadId: null,
  } as const;

  it("is the state's mark when the row has a state", () => {
    expect(quickOpenMarkOf({ ...quest, state: "Failed" })).toEqual({ state: "Failed" });
  });

  it("is the drawing of what it opens otherwise", () => {
    expect(quickOpenMarkOf(quest)).toEqual({ icon: "layers" });
    const action = { _tag: "Action", section: "actions", subtitle: null, title: "Open Lore" } as const;
    expect(quickOpenMarkOf({ ...action, actionId: "open-lore", id: "open-lore" })).toEqual({ icon: "book" });
  });
});
