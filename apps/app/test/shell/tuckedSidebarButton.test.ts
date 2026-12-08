import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ThemeProvider } from "../../src/foundation/themeContext";
import { TopBarSidebarButton } from "../../src/shell/topBarSidebarButton";
import { tuckedSidebarLabelOf } from "../../src/shell/useTuckedSidebarButton";

// The tucked sidebar's toggle carries the current Realm's Crest, so it carries its dot too (realm-workspaces task 56).

const render = (hasAttention: boolean) =>
  renderToStaticMarkup(
    createElement(
      ThemeProvider,
      { look: "Dark", realmTheme: { _tag: "Classic", name: "One" } },
      createElement(TopBarSidebarButton, {
        activeStyle: {},
        baseStyle: {},
        icon: null,
        sidebar: {
          crest: { emblem: "compass", hue: 38 },
          hasAttention,
          isPinned: false,
          onToggle: () => {},
          side: "left",
        },
      }),
    ),
  );

describe("showing the tucked sidebar's toggle", () => {
  it("names the Realm that needs the owner beside the Inbox count", () => {
    expect(tuckedSidebarLabelOf("Iskios", 0, false)).toBe("Show sidebar (⌘B)");
    expect(tuckedSidebarLabelOf("Iskios", 2, false)).toBe("Show sidebar, 2 in Inbox (⌘B)");
    expect(tuckedSidebarLabelOf("Iskios", 2, true)).toBe("Show sidebar, 2 in Inbox, Iskios, needs you (⌘B)");
  });

  it("draws a dot on the Crest only when its Realm needs the owner", () => {
    expect(render(true)).toContain('data-testid="crest-needs-owner"');
    expect(render(false)).not.toContain('data-testid="crest-needs-owner"');
  });
});
