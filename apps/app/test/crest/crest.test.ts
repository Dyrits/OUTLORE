import { RealmId } from "@outlore/contracts";
import { createElement, isValidElement, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CrestPill, type CrestPillRealm } from "../../src/crest/crestPill";
import {
  chooseCrestPillStyle,
  createCrestPillPreference,
  crestPillStorageKey,
  crestPillStyleOf,
  crestPillStyles,
  useCrestPillStyle,
} from "../../src/crest/crestPillPreference";
import { crestLabelOf, crestPillRealmsOf, crestTargetSize, phoneHitSlopOf } from "../../src/crest/crestPillRealms";
import { ThemeProvider } from "../../src/foundation/themeContext";

const sampleRealms: ReadonlyArray<CrestPillRealm> = [
  { crest: { number: 6 }, id: "iskios", isReachable: true, key: "local/iskios", name: "Iskios" },
  // A number no set holds, so Work draws its initial whatever the app's art contains.
  { crest: { number: 987_654 }, id: "work", isReachable: true, key: "local/work", name: "Work" },
  { crest: { number: 145 }, id: "remote", isReachable: false, key: "lab/remote", name: "Remote Lab" },
];

const renderThemed = (element: ReturnType<typeof createElement>): string =>
  renderToStaticMarkup(
    createElement(ThemeProvider, { look: "Dark", realmTheme: { _tag: "Classic", name: "One" } }, element),
  );

const findAll = (node: ReactNode, matches: (props: Record<string, unknown>) => boolean): ReactElement[] => {
  if (!isValidElement(node)) return Array.isArray(node) ? node.flatMap((child) => findAll(child, matches)) : [];
  const props = node.props as Record<string, unknown>;
  return [...(matches(props) ? [node] : []), ...findAll(props.children as ReactNode, matches)];
};

function StyleProbe() {
  return createElement("span", null, useCrestPillStyle());
}

describe("rendering CrestPill", () => {
  it("names unreachable Realms and expands touch targets to 44 points on a phone", () => {
    expect(crestTargetSize).toBe(24);
    expect(phoneHitSlopOf(false)).toBe(0);
    expect(crestTargetSize + 2 * phoneHitSlopOf(true)).toBe(44);
    expect(crestLabelOf({ isReachable: true, name: "Work" })).toBe("Work");
    expect(crestLabelOf({ isReachable: false, name: "Remote Lab" })).toBe("Remote Lab (unreachable)");
    expect(crestLabelOf({ hostName: "Work Mac", isReachable: true, name: "Iskios" })).toBe("Iskios — Work Mac");
    expect(crestLabelOf({ hostName: "Work Mac", isReachable: false, name: "Iskios" })).toBe(
      "Iskios — Work Mac (unreachable)",
    );
  });

  it("includes the host name in Crest labels only when Realms span more than one host", () => {
    const singleHostCards = [
      {
        crest: { number: 6 },
        hostId: "local",
        hostName: "Local",
        id: RealmId.make("iskios"),
        isReachable: true,
        look: "System" as const,
        name: "Iskios",
        position: 0,
        theme: { _tag: "Classic" as const, name: "Iskios" as const },
      },
      {
        crest: { number: 210 },
        hostId: "local",
        hostName: "Local",
        id: RealmId.make("work"),
        isReachable: false,
        look: "Dark" as const,
        name: "Work",
        position: 1,
        theme: { _tag: "Classic" as const, name: "One" as const },
      },
    ];
    expect(crestPillRealmsOf(singleHostCards).map(crestLabelOf)).toEqual(["Iskios", "Work (unreachable)"]);

    const multiHostCards = [
      singleHostCards[0],
      {
        ...singleHostCards[0],
        hostId: "work-mac",
        hostName: "Work Mac",
        isReachable: false,
      },
    ];
    const multiHostPill = crestPillRealmsOf(multiHostCards);
    expect(multiHostPill.map(crestLabelOf)).toEqual(["Iskios — Local", "Iskios — Work Mac (unreachable)"]);

    const markup = renderThemed(
      createElement(CrestPill, {
        activeKey: "local/iskios",
        onSelectRealm: () => {},
        realms: multiHostPill,
        style: "Icons",
      }),
    );
    expect(markup).toContain('aria-label="Iskios — Local"');
    expect(markup).toContain('aria-label="Iskios — Work Mac (unreachable)"');
  });

  it("renders Realms as Crest icons with accessible names, unreachable dimming and mark, and an add button", () => {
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
    // Crests the app does not hold draw as their Realm's initial.
    expect(markup).toContain(">W<");
    expect(markup).toContain('data-testid="crest-unreachable"');
    expect(markup).toMatch(
      /aria-label="Remote Lab \(unreachable\)"[^>]*><div class="(?![^"]*r-borderWidth-)[^"]*r-opacity-/,
    );
  });

  it("highlights only the active Realm's Crest icon", () => {
    const markup = renderThemed(
      createElement(CrestPill, {
        activeKey: "local/iskios",
        onSelectRealm: () => {},
        realms: sampleRealms,
        style: "Icons",
      }),
    );
    const openingTagOf = (name: string): string =>
      markup.match(new RegExp(`<[a-z]+[^>]*aria-label="${name}"[^>]*>`))?.[0] ?? "";
    expect(openingTagOf("Iskios")).toContain("r-backgroundColor-");
    expect(openingTagOf("Work")).toContain('aria-label="Work"');
    expect(openingTagOf("Work")).not.toContain("r-backgroundColor-");
  });

  it("renders Realms as dots with active filled, inactive outlined, unreachable dimmed and marked, and hover handlers", () => {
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
    expect(markup).not.toContain(">W<");
    expect(markup).toContain('data-testid="crest-unreachable"');
    expect(markup).toMatch(/aria-label="Iskios"[^>]*><div[^>]*r-backgroundColor-/);
    expect(markup).toMatch(/aria-label="Work"[^>]*><div(?![^>]*r-backgroundColor-)[^>]*r-borderWidth-/);
    expect(markup).toMatch(/aria-label="Remote Lab \(unreachable\)"[^>]*><div[^>]*r-opacity-/);

    let tree: ReactNode = null;
    renderThemed(
      createElement(() => {
        tree = CrestPill({
          activeKey: "local/iskios",
          onSelectRealm: () => {},
          realms: sampleRealms,
          style: "Dots",
        });
        return null;
      }),
    );
    const buttons = findAll(tree, (props) => props.accessibilityRole === "button");
    expect(buttons).toHaveLength(3);
    for (const button of buttons) {
      const props = button.props as { onHoverIn?: unknown; onHoverOut?: unknown };
      expect(typeof props.onHoverIn).toBe("function");
      expect(typeof props.onHoverOut).toBe("function");
    }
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

  it("reads, writes, and notifies listeners through the device storage adapter", () => {
    const values = new Map<string, string>([[crestPillStorageKey, "Dots"]]);
    const storage = {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => {
        values.set(key, value);
      },
    };
    const preference = createCrestPillPreference(storage);
    let notifications = 0;
    const unsubscribe = preference.subscribe(() => {
      notifications += 1;
    });
    expect(preference.read()).toBe("Dots");
    preference.choose("Icons");
    expect(preference.read()).toBe("Icons");
    expect(values.get(crestPillStorageKey)).toBe("Icons");
    expect(notifications).toBe(1);
    unsubscribe();
    preference.choose("Dots");
    expect(notifications).toBe(1);
  });

  it("updates the active preference when chosen", () => {
    chooseCrestPillStyle("Dots");
    expect(renderToStaticMarkup(createElement(StyleProbe))).toContain("Dots");
    chooseCrestPillStyle("Icons");
    expect(renderToStaticMarkup(createElement(StyleProbe))).toContain("Icons");
  });
});
