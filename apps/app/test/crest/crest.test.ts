import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import {
  CrestPill,
  type CrestPillRealm,
  CrestView,
  chooseCrestPillStyle,
  crestColorsOf,
  crestOf,
  crestPillStyleOf,
  crestPillStyles,
  shieldPath,
  shuffleCrest,
  useCrestPillStyle,
} from "../../src/crest";
import { contrastOf } from "../../src/foundation/colorMix";
import { emblemPaths, isEmblemName } from "../../src/foundation/emblems";
import { ThemeProvider } from "../../src/foundation/themeContext";

// The vitest alias replaces react-native-svg with a null stand-in, so this test renders plain SVG elements to inspect shield and emblem markup.
vi.mock("react-native-svg", async () => {
  const { createElement: makeElement } = await import("react");
  return {
    default: (props: { children?: unknown; stroke?: string; viewBox?: string }) =>
      makeElement("svg", { stroke: props.stroke, viewBox: props.viewBox }, props.children as never),
    Path: (props: { d: string; fill?: string; stroke?: string }) =>
      makeElement("path", { d: props.d, fill: props.fill, stroke: props.stroke }),
  };
});

const sampleRealms: ReadonlyArray<CrestPillRealm> = [
  { crest: { emblem: "compass", hue: 38 }, id: "iskios", isReachable: true, key: "local/iskios", name: "Iskios" },
  { crest: { emblem: "castle", hue: 210 }, id: "work", isReachable: true, key: "local/work", name: "Work" },
  { crest: { emblem: "anchor", hue: 145 }, id: "remote", isReachable: false, key: "lab/remote", name: "Remote Lab" },
];

const renderThemed = (element: ReturnType<typeof createElement>): string =>
  renderToStaticMarkup(
    createElement(ThemeProvider, { look: "Dark", realmTheme: { _tag: "Classic", name: "One" } }, element),
  );

function StyleProbe() {
  return createElement("span", null, useCrestPillStyle());
}

describe("deriving and shuffling Realm Crests", () => {
  it("returns the same emblem and hue for the same Realm identifier", () => {
    const first = crestOf("realm-personal");
    const second = crestOf("realm-personal");
    expect(first).toEqual(second);
    expect(isEmblemName(first.emblem)).toBe(true);
    expect(first.hue).toBeGreaterThanOrEqual(0);
    expect(first.hue).toBeLessThan(360);
  });

  it("varies default Crests across distinct identifiers", () => {
    const crests = ["iskios", "personal", "pro", "lab", "sandbox"].map((id) => crestOf(id));
    const uniquePairs = new Set(crests.map((crest) => `${crest.emblem}:${crest.hue}`));
    expect(uniquePairs.size).toBeGreaterThan(3);
  });

  it("shuffles to a valid emblem and hue with deterministic seeding", () => {
    const seededFirst = shuffleCrest(0.25);
    const seededAgain = shuffleCrest(0.25);
    const seededOther = shuffleCrest(0.75);
    expect(seededFirst).toEqual(seededAgain);
    expect(seededFirst).not.toEqual(seededOther);
    expect(isEmblemName(seededFirst.emblem)).toBe(true);
    expect(seededFirst.hue).toBeGreaterThanOrEqual(0);
    expect(seededFirst.hue).toBeLessThan(360);
  });

  it("keeps emblem ink at or above 4.5:1 WCAG contrast against the shield fill across twelve hues", () => {
    for (let hue = 0; hue < 360; hue += 30) {
      const { fill, ink, stroke } = crestColorsOf(hue);
      expect(fill).toMatch(/^#[0-9a-f]{6}$/);
      expect(ink).toMatch(/^#[0-9a-f]{6}$/);
      expect(stroke).toMatch(/^#[0-9a-f]{6}$/);
      expect(contrastOf(ink, fill)).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe("rendering CrestView", () => {
  it("draws the shield plate in the hue colors with its centered emblem", () => {
    const crest = { emblem: "crown", hue: 220 };
    const { fill, ink, stroke } = crestColorsOf(crest.hue);
    const markup = renderThemed(createElement(CrestView, { crest, isActive: true, size: 28 }));
    expect(markup).toContain(`d="${shieldPath}"`);
    expect(markup).toContain(`fill="${fill}"`);
    expect(markup).toContain(`stroke="${stroke}"`);
    expect(markup).toContain(`stroke="${ink}"`);
    expect(markup).toContain(`d="${emblemPaths.crown[0]}"`);
  });

  it("falls back to the compass emblem when the stored emblem name is unknown or inherited", () => {
    const markup = renderThemed(createElement(CrestView, { crest: { emblem: "constructor", hue: 90 } }));
    expect(markup).toContain(`d="${emblemPaths.compass[0]}"`);
  });

  it("dims the shield when marked unreachable", () => {
    const normal = renderThemed(createElement(CrestView, { crest: { emblem: "star", hue: 300 }, isDimmed: false }));
    const dimmed = renderThemed(createElement(CrestView, { crest: { emblem: "star", hue: 300 }, isDimmed: true }));
    expect(normal).not.toContain("r-opacity-");
    expect(dimmed).toContain("r-opacity-");
  });
});

describe("rendering CrestPill", () => {
  it("renders Realms as Crest icons with accessible names, unreachable dimming, and an add button", () => {
    const markup = renderThemed(
      createElement(CrestPill, {
        activeKey: "local/iskios",
        onAddRealm: () => {},
        onSelectRealm: () => {},
        realms: sampleRealms,
        style: "Icons",
      }),
    );
    expect(markup).toContain('aria-label="Iskios"');
    expect(markup).toContain('aria-label="Work"');
    expect(markup).toContain('aria-label="Remote Lab (unreachable)"');
    expect(markup).toContain('aria-label="Add Realm"');
    expect(markup).toContain(`d="${shieldPath}"`);
    expect(markup).toContain("r-opacity-");
  });

  it("renders Realms as 8px dots with active filled, inactive outlined, and unreachable dimmed", () => {
    const markup = renderThemed(
      createElement(CrestPill, {
        activeKey: "local/iskios",
        onSelectRealm: () => {},
        realms: sampleRealms,
        style: "Dots",
      }),
    );
    expect(markup).toContain('aria-label="Iskios"');
    expect(markup).toContain('aria-label="Work"');
    expect(markup).toContain('aria-label="Remote Lab (unreachable)"');
    expect(markup).not.toContain('aria-label="Add Realm"');
    expect(markup).not.toContain(`d="${shieldPath}"`);
    expect(markup).toMatch(/aria-label="Iskios"[^>]*><div[^>]*r-backgroundColor-/);
    expect(markup).toMatch(/aria-label="Work"[^>]*><div(?![^>]*r-backgroundColor-)[^>]*r-borderWidth-/);
    expect(markup).toMatch(/aria-label="Remote Lab \(unreachable\)"[^>]*><div[^>]*r-opacity-/);
  });
});

describe("storing the Crest pill display preference", () => {
  it("parses Icons and Dots and defaults to Icons for missing or invalid values", () => {
    expect(crestPillStyles).toEqual(["Icons", "Dots"]);
    expect(crestPillStyleOf("Icons")).toBe("Icons");
    expect(crestPillStyleOf("Dots")).toBe("Dots");
    expect(crestPillStyleOf(null)).toBe("Icons");
    expect(crestPillStyleOf("Unknown")).toBe("Icons");
  });

  it("updates the active preference when chosen", () => {
    chooseCrestPillStyle("Dots");
    expect(renderToStaticMarkup(createElement(StyleProbe))).toContain("Dots");
    chooseCrestPillStyle("Icons");
    expect(renderToStaticMarkup(createElement(StyleProbe))).toContain("Icons");
  });
});
