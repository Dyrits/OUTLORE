import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ThemeProvider } from "../../src/foundation/themeContext";
import { Choice } from "../../src/ui/pickers";
import { radioGroupKeysOf, radioKeyDownOf, radioKeyTargetOf, radioTabIndexOf } from "../../src/ui/radioKeys";
import { Steps } from "../../src/ui/steps";

const options = ["Low", "Medium", "High"] as const;

/** A radio group's elements as the key handler sees them, recording what takes the focus and what gets chosen. */
const pressOn = (key: string, index: number) => {
  const focused: number[] = [];
  const chosen: string[] = [];
  const radios = options.map((_option, position) => ({ focus: () => focused.push(position) }));
  let isPrevented = false;
  radioKeyDownOf<string>(options, (option) => chosen.push(option))({
    currentTarget: { querySelectorAll: () => radios },
    key,
    preventDefault: () => {
      isPrevented = true;
    },
    target: radios[index],
  });
  return { chosen, focused, isPrevented };
};

describe("moving through a radio group with the keyboard", () => {
  it("steps forward with the right and down arrows and wraps at the end", () => {
    expect(radioKeyTargetOf("ArrowRight", 0, 3)).toBe(1);
    expect(radioKeyTargetOf("ArrowDown", 2, 3)).toBe(0);
  });

  it("steps back with the left and up arrows and wraps at the start", () => {
    expect(radioKeyTargetOf("ArrowLeft", 1, 3)).toBe(0);
    expect(radioKeyTargetOf("ArrowUp", 0, 3)).toBe(2);
  });

  it("leaves other keys and keys from outside the group alone", () => {
    expect(radioKeyTargetOf("Tab", 0, 3)).toBeNull();
    expect(radioKeyTargetOf("ArrowRight", -1, 3)).toBeNull();
  });

  it("focuses and checks the radio an arrow moves to", () => {
    expect(pressOn("ArrowRight", 0)).toEqual({ chosen: ["Medium"], focused: [1], isPrevented: true });
  });

  it("checks the focused radio with Space without scrolling the page", () => {
    expect(pressOn(" ", 2)).toEqual({ chosen: ["High"], focused: [2], isPrevented: true });
  });

  it("does nothing for a key the group does not own", () => {
    expect(pressOn("a", 0)).toEqual({ chosen: [], focused: [], isPrevented: false });
  });
});

const radiosOf = (markup: string) => markup.match(/<[a-z]+[^>]*role="radio"[^>]*>/g) ?? [];
const tabStopsOf = (markup: string) => radiosOf(markup).map((tag) => tag.match(/tabindex="(-?\d+)"/)?.[1] ?? null);

const markupOf = (control: ReturnType<typeof createElement>) =>
  renderToStaticMarkup(createElement(ThemeProvider, { look: "Light" }, control));

describe("tabbing into a radio group", () => {
  it("gives the one tab stop to the checked radio, or to the first when none is checked", () => {
    expect([0, 1, 2].map((index) => radioTabIndexOf(index, 1))).toEqual([-1, 0, -1]);
    expect([0, 1, 2].map((index) => radioTabIndexOf(index, -1))).toEqual([0, -1, -1]);
  });

  it("stops once in a scale of steps", () => {
    const steps = createElement(Steps<string>, {
      accessibilityLabel: "Effort",
      label: (option: string) => option,
      onChange: () => {},
      options,
      value: "Medium",
    });
    expect(tabStopsOf(markupOf(steps))).toEqual(["-1", "0", "-1"]);
  });

  it("keeps a nonempty accessible label on every step even when a stop displays no text", () => {
    const withValueLabel = createElement(Steps<string>, {
      accessibilityLabel: "Effort",
      label: (option: string) => (option === "Medium" ? "" : option),
      onChange: () => {},
      options,
      value: "Medium",
      valueLabel: (option: string) => `${option} effort`,
    });
    const labels = radiosOf(markupOf(withValueLabel)).map((tag) => tag.match(/aria-label="([^"]*)"/)?.[1] ?? null);
    expect(labels).toEqual(["Low effort", "Medium effort", "High effort"]);

    const withoutValueLabel = createElement(Steps<string>, {
      accessibilityLabel: "Effort",
      label: (option: string) => (option === "Medium" ? "" : option),
      onChange: () => {},
      options,
      value: "Medium",
    });
    const fallbackLabels = radiosOf(markupOf(withoutValueLabel)).map(
      (tag) => tag.match(/aria-label="([^"]*)"/)?.[1] ?? null,
    );
    expect(fallbackLabels).toEqual(["Low", "Medium", "High"]);
  });

  it("stops once in a segmented control", () => {
    const segmented = createElement(Choice<string>, {
      label: (option: string) => option,
      onChange: () => {},
      options,
      value: "High",
    });
    expect(tabStopsOf(markupOf(segmented))).toEqual(["-1", "-1", "0"]);
  });

  it("takes a disabled group out of the tab order and gives it no keys", () => {
    const disabled = createElement(Choice<string>, {
      isDisabled: true,
      label: (option: string) => option,
      onChange: () => {},
      options,
      value: "High",
    });
    expect(tabStopsOf(markupOf(disabled))).toEqual(["-1", "-1", "-1"]);
    expect(radioGroupKeysOf(options, () => {}, true)).toEqual({});
  });
});
