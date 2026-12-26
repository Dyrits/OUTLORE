import { describe, expect, it } from "vitest";
import { isWidgetSpace } from "../../src/ui/widgetKeys";

const press = { defaultPrevented: false, key: " ", role: "checkbox", tag: "DIV" };

describe("Space on a widget the web draws as a div", () => {
  it("presses a checkbox, a radio, a switch, a tab and a menu item", () => {
    for (const role of ["checkbox", "menuitem", "menuitemcheckbox", "radio", "switch", "tab"]) {
      expect(isWidgetSpace({ ...press, role })).toBe(true);
    }
  });

  it("leaves what presses itself, what something nearer took, and what is no widget", () => {
    expect(isWidgetSpace({ ...press, tag: "BUTTON" })).toBe(false);
    expect(isWidgetSpace({ ...press, tag: "INPUT" })).toBe(false);
    expect(isWidgetSpace({ ...press, defaultPrevented: true })).toBe(false);
    expect(isWidgetSpace({ ...press, key: "Enter" })).toBe(false);
    expect(isWidgetSpace({ ...press, role: null })).toBe(false);
    expect(isWidgetSpace({ ...press, role: "dialog" })).toBe(false);
  });
});
