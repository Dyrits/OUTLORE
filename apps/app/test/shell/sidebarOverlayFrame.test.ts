import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { View } from "react-native";
import { afterEach, describe, expect, it } from "vitest";
import { chooseIslands } from "../../src/foundation/islands";
import { ThemeProvider } from "../../src/foundation/theme";
import { SidebarOverlay } from "../../src/shell/sidebarOverlay";

const overlayMarkup = (isOpen: boolean): string => {
  const props: Parameters<typeof SidebarOverlay>[0] = {
    children: createElement(View),
    isOpen,
    side: "left",
    width: 280,
  };
  return renderToStaticMarkup(createElement(ThemeProvider, null, createElement(SidebarOverlay, props)));
};

describe("drawing the sidebar overlay in each layout", () => {
  afterEach(() => {
    chooseIslands({ gap: 10, layout: "islands" });
  });

  it("stands the overlay off the window's edges by the gap in the Islands layout", () => {
    chooseIslands({ gap: 14, layout: "islands" });
    const markup = overlayMarkup(true);
    expect(markup).toContain("left:14px");
    expect(markup).toContain("bottom:14px");
    expect(markup).not.toContain("box-shadow:0 0 24px");
  });

  it("keeps the overlay against the window's edge, raised while open, in the flat layout", () => {
    chooseIslands({ layout: "flat" });
    expect(overlayMarkup(true)).toContain("0 0 24px");
    expect(overlayMarkup(true)).not.toContain("bottom:10px");
    expect(overlayMarkup(false)).not.toContain("0 0 24px");
  });
});
