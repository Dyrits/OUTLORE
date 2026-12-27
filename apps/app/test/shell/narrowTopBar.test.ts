import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ThemeProvider } from "../../src/foundation/themeContext";
import { NarrowTopBar } from "../../src/shell/topBar";

// The narrow window's and the phone's header carries the current Realm's Crest, so it carries its dot too (CHG-0990).

const render = (hasAttention: boolean) =>
  renderToStaticMarkup(
    createElement(
      ThemeProvider,
      { look: "Dark", realmTheme: { _tag: "Classic", name: "One" } },
      createElement(NarrowTopBar, {
        details: null,
        header: null,
        isMenuOpen: false,
        onBack: () => {},
        onMenu: () => {},
        realm: { crest: { number: 6 }, hasAttention, name: "Iskios" },
        title: "Chronicle",
      }),
    ),
  );

describe("showing the narrow header's Crest", () => {
  it("draws a dot and says the Realm needs you only when it does", () => {
    expect(render(true)).toContain('data-testid="crest-needs-owner"');
    expect(render(true)).toContain('aria-label="Iskios, needs you"');
    expect(render(false)).not.toContain('data-testid="crest-needs-owner"');
    expect(render(false)).not.toContain("needs you");
  });
});
