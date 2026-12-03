import { act, createElement } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { useFocusReturn } from "../../src/shell/realmSidebar/useFocusReturn";
import { createStandInRoot } from "../fixtures/standInRoot";

const cleanups: Array<() => void> = [];

afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup();
});

/** The least of a page focus moves on: its body, and controls that take focus while they are on it. */
const fakePage = () => {
  const body = { focus: () => {}, isConnected: true };
  const page = { activeElement: body as object | null, body };
  const makeControl = () => {
    const control = {
      focus: () => {
        page.activeElement = control;
      },
      isConnected: true,
    };
    return control;
  };
  Reflect.set(globalThis, "document", page);
  cleanups.push(() => Reflect.deleteProperty(globalThis, "document"));
  return { makeControl, page };
};

type FocusReturn = ReturnType<typeof useFocusReturn>;

// A component that draws nothing, which runs the hook as a flyout listing one place does and hands each render's result over.
function Probe({ onRender, placeKey }: { readonly onRender: (next: FocusReturn) => void; readonly placeKey: string }) {
  onRender(useFocusReturn(placeKey));
  return null;
}

const mountFlyout = () => {
  const root = createStandInRoot();
  cleanups.unshift(root.unmount);
  const renders: FocusReturn[] = [];
  const inside = new Set<unknown>();
  const frame = { contains: (node: unknown) => inside.has(node) };
  const open = (placeKey: string) => {
    root.render(createElement(Probe, { onRender: (next) => renders.push(next), placeKey }));
    renders.at(-1)?.frameRef(frame);
  };
  const returnFocus = () => act(() => renders.at(-1)?.returnFocus());
  return { inside, open, returnFocus };
};

describe("returning focus as a flyout closes", () => {
  it("gives focus back to the control that opened it", () => {
    const { makeControl, page } = fakePage();
    const flyout = mountFlyout();
    const chip = makeControl();
    const close = makeControl();
    flyout.inside.add(close);
    chip.focus();
    flyout.open("work");
    close.focus();

    flyout.returnFocus();

    expect(page.activeElement).toBe(chip);
  });

  it("gives focus back to the control that last chose what it lists", () => {
    const { makeControl, page } = fakePage();
    const flyout = mountFlyout();
    const first = makeControl();
    const second = makeControl();
    first.focus();
    flyout.open("work");
    second.focus();
    flyout.open("home");
    page.activeElement = page.body;

    flyout.returnFocus();

    expect(page.activeElement).toBe(second);
  });

  it("leaves focus where it is once it has moved elsewhere on the page", () => {
    const { makeControl, page } = fakePage();
    const flyout = mountFlyout();
    const chip = makeControl();
    const composer = makeControl();
    chip.focus();
    flyout.open("work");
    composer.focus();

    flyout.returnFocus();

    expect(page.activeElement).toBe(composer);
  });

  it("leaves focus alone when the control that opened it has left the page", () => {
    const { makeControl, page } = fakePage();
    const flyout = mountFlyout();
    const chip = makeControl();
    chip.focus();
    flyout.open("work");
    chip.isConnected = false;
    page.activeElement = page.body;

    flyout.returnFocus();

    expect(page.activeElement).toBe(page.body);
  });
});
