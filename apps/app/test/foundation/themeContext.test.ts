import type { RealmLook, RealmTheme } from "@outlore/contracts";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Text } from "react-native";
import { describe, expect, it } from "vitest";
import { palettes } from "../../src/foundation/palettes";
import { makeThemedStyles, ThemeProvider, useTheme } from "../../src/foundation/themeContext";

const useSampleStyles = makeThemedStyles((colors) => ({
  label: { color: colors.text },
}));

function SampleProbe() {
  const { colors, scheme } = useTheme();
  const styles = useSampleStyles();
  return createElement(Text, { style: styles.label }, `${scheme}:${colors.page}`);
}

describe("providing reactive theme tokens with ThemeProvider", () => {
  it("recolors consumers in place when switching Realm theme and Look", () => {
    const renderWith = (realmTheme: RealmTheme, look: RealmLook) =>
      renderToStaticMarkup(createElement(ThemeProvider, { look, realmTheme }, createElement(SampleProbe)));

    const catppuccinDark = renderWith({ _tag: "Classic", name: "Catppuccin" }, "Dark");
    expect(catppuccinDark).toContain(`dark:${palettes.catppuccin.dark.page}`);

    const flexokiLight = renderWith({ _tag: "Classic", name: "Flexoki" }, "Light");
    expect(flexokiLight).toContain(`light:${palettes.flexoki.light.page}`);
  });
});
