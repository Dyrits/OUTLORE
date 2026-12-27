import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { CompanionBody } from "../../src/editors/companionBody";

// A phone's screen reader reads accessibilityState, which react-native-web drops, so it is written out here.
vi.mock("react-native", async () => {
  const web = await import("react-native-web");
  const { createElement: create } = await import("react");
  return {
    ...web,
    Pressable: ({ accessibilityState, ...props }: { accessibilityState?: { selected?: boolean } }) =>
      create(web.Pressable, { ...props, dataSet: { selected: String(accessibilityState?.selected) } } as never),
  };
});
vi.mock("react-native-svg", () => ({ default: () => null, Path: () => null }));

describe("the models of the Companion picker", () => {
  it("tells a phone's screen reader which model is chosen", () => {
    const markup = renderToStaticMarkup(
      createElement(CompanionBody, {
        accountId: null,
        effort: "default",
        effortOptions: ["default"],
        harness: "claude",
        harnesses: null,
        isAccountShown: true,
        model: "claude-haiku-4-5",
        onEffort: () => {},
        onModel: () => {},
      }),
    );
    expect(markup.match(/data-selected="true"/g) ?? []).toHaveLength(1);
  });
});
