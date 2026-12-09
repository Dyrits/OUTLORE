import { ThreadId } from "@outlore/contracts";
import { act, createElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { focusThreadComposerOnceDrawn, registerComposerFocus } from "../../src/conversation/useComments";
import { useQuestComposerReveal } from "../../src/shell/columns/useQuestComposerReveal";
import { createStandInPage, type StandInPage } from "../fixtures/standInPage";

// A message box asked for before it is drawn takes the focus when it is, unless the owner has since gone elsewhere.

let page: StandInPage | null = null;
const registrations: Array<() => void> = [];
afterEach(() => {
  for (const unregister of registrations.splice(0)) unregister();
  page?.unmount();
  page = null;
});

/** Draws the box of `threadId`, as its composer does on mounting, and says whether it was focused. */
const drawBox = (threadId: string) => {
  const focus = vi.fn();
  act(() => {
    registrations.push(registerComposerFocus(threadId, focus));
  });
  return focus;
};

/** A page with a control the request comes from and another one the owner may go to. */
const twoControls = () => {
  const drawn = createStandInPage();
  page = drawn;
  drawn.render(
    createElement(
      "div",
      null,
      createElement("button", { id: "asked", type: "button" }),
      createElement("input", { id: "other" }),
    ),
  );
  const asked = drawn.byId("asked");
  const other = drawn.byId("other");
  if (asked === null || other === null) throw new Error("The controls are not drawn.");
  return { asked, other };
};

describe("a message box asked for before it is drawn", () => {
  it("leaves the focus on the control the owner moved to meanwhile", () => {
    const { asked, other } = twoControls();
    asked.focus();
    focusThreadComposerOnceDrawn("moved");
    other.focus();
    expect(drawBox("moved")).not.toHaveBeenCalled();
    // The request is spent: a later box of the thread takes no focus either.
    other.blur();
    expect(drawBox("moved")).not.toHaveBeenCalled();
  });

  it.each(["stays on the control that asked", "rests on nothing"])("takes the focus when it %s", (rest) => {
    const { asked } = twoControls();
    asked.focus();
    focusThreadComposerOnceDrawn(rest);
    if (rest === "rests on nothing") asked.blur();
    expect(drawBox(rest)).toHaveBeenCalledTimes(1);
  });
});

type Reveal = (threadId: string) => void;

/** The quest column as the hook sees it, handing out how a comment focuses a box. */
function QuestHost({ isQuestShown, take }: { isQuestShown: boolean; take: (reveal: Reveal) => void }) {
  take(useQuestComposerReveal({ isQuestShown, questThreadId: ThreadId.make("quest"), setColumns: () => {} }));
  return null;
}

describe("a second comment while the quest's box is still being read", () => {
  it("keeps the focus asked for by the first", () => {
    const drawn = createStandInPage();
    page = drawn;
    let reveal: Reveal = () => {};
    const take = (next: Reveal) => {
      reveal = next;
    };
    drawn.render(createElement(QuestHost, { isQuestShown: false, take }));
    act(() => reveal("quest"));
    // The column now shows, its conversation still being read; a second comment arrives.
    drawn.render(createElement(QuestHost, { isQuestShown: true, take }));
    act(() => reveal("quest"));
    expect(drawBox("quest")).toHaveBeenCalledTimes(1);
  });
});
