import { describe, expect, it } from "vitest";
import {
  actionsShownOf,
  cannotHoverOf,
  type HoverMediaQuery,
  subscribeCannotHover,
} from "../../src/conversation/messageActionsShown";

describe("message action icons on a pointer device", () => {
  it("hides the icons while the pointer is off the message and it has no focus", () => {
    expect(actionsShownOf({ cannotHover: false, isHovered: false })).toBe(false);
  });

  it("shows the icons while the pointer is on the message or it has focus", () => {
    expect(actionsShownOf({ cannotHover: false, isHovered: true })).toBe(true);
  });
});

describe("message action icons on a device that cannot hover", () => {
  it("keeps the icons shown when the pointer is off the message and focus has left", () => {
    expect(actionsShownOf({ cannotHover: true, isHovered: false })).toBe(true);
  });
});

describe("hover capability of the device", () => {
  it("reads a device with no hovering pointer as one that cannot hover", () => {
    expect(cannotHoverOf((query) => query === "(hover: none)")).toBe(true);
  });

  it("reads a device with a hovering pointer as one that can hover", () => {
    expect(cannotHoverOf(() => false)).toBe(false);
  });

  it("takes a window that cannot answer the query to hover", () => {
    expect(cannotHoverOf(() => undefined)).toBe(false);
  });

  it("asks the window the hover query and no other", () => {
    const asked: string[] = [];
    cannotHoverOf((query) => {
      asked.push(query);
      return false;
    });
    expect(asked).toEqual(["(hover: none)"]);
  });

  it("watches hover capability changes and removes its listener on cleanup", () => {
    const listeners = new Set<() => void>();
    const mediaQuery: HoverMediaQuery = {
      addEventListener: (_type, listener) => listeners.add(listener),
      matches: false,
      removeEventListener: (_type, listener) => listeners.delete(listener),
    };
    let notified = 0;
    const leave = subscribeCannotHover(
      (query) => (query === "(hover: none)" ? mediaQuery : undefined),
      () => {
        notified += 1;
      },
    );
    for (const listener of listeners) listener();
    expect(notified).toBe(1);
    leave();
    expect(listeners.size).toBe(0);
    expect(() => subscribeCannotHover(undefined, () => {})()).not.toThrow();
  });
});
