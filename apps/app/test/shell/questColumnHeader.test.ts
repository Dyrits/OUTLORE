import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { StyleSheet, View } from "react-native";
import { describe, expect, it, vi } from "vitest";

// A narrow window on macOS has no top bar over Details, so its header stands clear of the window's own buttons.

// The class react-native-web gives a view inset by the buttons' width.
const insetClass = /r-paddingLeft-\w+/.exec(
  renderToStaticMarkup(createElement(View, { style: StyleSheet.create({ inset: { paddingLeft: 82 } }).inset })),
)?.[0];

const headerOf = async (hasOwnTitleBar: boolean) => {
  vi.resetModules();
  vi.stubGlobal("window", { outlore: { hasOwnTitleBar } });
  const { QuestColumn } = await import("../../src/shell/topBar");
  const props = { children: null, isWide: false, onClose: () => {}, questTitle: "Release 2.4", width: 320 };
  const column = createElement(QuestColumn, props);
  const markup = renderToStaticMarkup(column);
  vi.unstubAllGlobals();
  return markup;
};

describe("the narrow Details header", () => {
  it("is inset where the app draws the title bar, and only there", async () => {
    expect(insetClass).toBeDefined();
    expect(await headerOf(true)).toContain(insetClass);
    expect(await headerOf(false)).not.toContain(insetClass);
  });
});
