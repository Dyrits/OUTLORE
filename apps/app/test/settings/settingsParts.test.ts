import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { SettingsCard, SettingsMenu } from "../../src/settings/settingsParts";

// The parts are drawn with react-native; react-native-web renders the same tree to static markup.
vi.mock("react-native", async () => await import("react-native-web"));
vi.mock("react-native-svg", () => ({
  Circle: () => null,
  default: () => null,
  Path: () => null,
  Rect: () => null,
}));

describe("the headings of the Workshop", () => {
  it("titles the menu and each card under the section's own heading", () => {
    const menu = renderToStaticMarkup(createElement(SettingsMenu, { active: "providers", onChoose: () => {} }));
    const card = renderToStaticMarkup(createElement(SettingsCard, { title: "Accounts" }));
    expect(menu).toMatch(/<h2[^>]*>Workshop<\/h2>/);
    expect(card).toMatch(/<h2[^>]*>Accounts<\/h2>/);
  });
});
