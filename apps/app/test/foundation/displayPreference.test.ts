import { act, createElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { chooseDensity, chooseTextSize } from "../../src/foundation/displayPreference";
import { densityOf, scaledText, textScales, textSizeOf } from "../../src/foundation/displayPreferenceRules";
import { makeThemedStyles } from "../../src/foundation/theme";
import { displayedStyleOf, sharedThemeStyle } from "../../src/foundation/themeStyle";
import { treeMetricsOf } from "../../src/shell/realmSidebar/treeRowRules";
import { mount, shows } from "../fixtures/mountedScreen";

// The device's text size and density (CHG-1081).

const useProbeStyles = makeThemedStyles((_colors, { isCompact }) => ({
  probe: { fontSize: 14, lineHeight: 21, padding: isCompact ? 8 : 12 },
}));

const Probe = () => {
  const { probe } = useProbeStyles();
  return createElement("p", null, `${probe.fontSize}/${probe.lineHeight}/${probe.padding}`);
};

afterEach(() => {
  act(() => {
    chooseTextSize("default");
    chooseDensity("comfortable");
  });
});

describe("the device's text size and density", () => {
  it("reads what was kept, and falls back to the design's own", () => {
    expect([textSizeOf("large"), textSizeOf("huge"), textSizeOf(null)]).toEqual(["large", "default", "default"]);
    expect([densityOf("compact"), densityOf("dense"), densityOf(null)]).toEqual([
      "compact",
      "comfortable",
      "comfortable",
    ]);
  });

  it("scales type and line height to whole numbers, and nothing else", () => {
    expect(scaledText({ fontSize: 14, lineHeight: 21, padding: 12 }, textScales.large)).toEqual({
      fontSize: 16,
      lineHeight: 24,
      padding: 12,
    });
    expect(scaledText({ fontSize: 12 }, textScales.small)).toEqual({ fontSize: 11 });
  });

  it("keeps one style object for each choice, and the theme's own for the default", () => {
    expect(displayedStyleOf(sharedThemeStyle, false, 1)).toBe(sharedThemeStyle);
    const compact = displayedStyleOf(sharedThemeStyle, true, 1);
    expect(compact).toMatchObject({ isCompact: true, textScale: 1 });
    expect(displayedStyleOf(sharedThemeStyle, true, 1)).toBe(compact);
  });

  it("restyles what is drawn as soon as either is chosen", async () => {
    const page = await mount(createElement(Probe));
    expect(shows(page, "14/21/12")).toBe(true);
    act(() => chooseTextSize("large"));
    expect(shows(page, "16/24/12")).toBe(true);
    act(() => chooseDensity("compact"));
    expect(shows(page, "16/24/8")).toBe(true);
  });

  it("keeps each choice on the device", () => {
    const kept = new Map<string, string>();
    vi.stubGlobal("localStorage", { setItem: (key: string, value: string) => kept.set(key, value) });
    act(() => {
      chooseTextSize("small");
      chooseDensity("compact");
    });
    vi.unstubAllGlobals();
    expect([...kept]).toEqual([
      ["outlore:text-size", "small"],
      ["outlore:density", "compact"],
    ]);
  });

  it("draws the sidebar's tree closer when rows are compact", () => {
    expect(treeMetricsOf("quest").minHeight).toBe(28);
    expect(treeMetricsOf("quest", true).minHeight).toBe(24);
  });
});
