// The three added themes as the app draws them, for the owner to keep or drop: `?view=swatches` or `?view=gallery&look=Dark|Light`.
import type { RealmLook } from "@outlore/contracts";
import { createElement as h } from "react";
import { createRoot } from "react-dom/client";
import { Text, View } from "react-native";
import { deriveTokens, ThemeProvider, useTheme } from "app-source/foundation/theme";
import { galleryThemeOf } from "app-source/foundation/themes/themeGallery";
import { RealmAppearanceRows } from "app-source/realms/appearance/realmAppearanceRows";

const query = new URLSearchParams(location.search);
const font = 'system-ui, -apple-system, "Segoe UI", sans-serif';
const named = ["ground", "sidebar", "page", "surface", "text", "textMuted", "accent", "edge"] as const;
const states = [["Underway", "underway"], ["Done", "success"], ["Waiting", "violet"], ["Attention", "warning"], ["Failed", "danger"]] as const;

const text = (style: object, children: string) => h(Text, { style: { fontFamily: font, fontSize: 13, ...style } }, children);

const Window = ({ name, scheme }: { name: "DeepNight" | "Tide" | "Parchment"; scheme: "dark" | "light" }) => {
  const { colors } = deriveTokens({ _tag: "Classic", name }, "System", scheme);
  const edge = { borderColor: colors.edge, borderWidth: 1, borderRadius: 6 };
  return h(View, { style: { width: 470, backgroundColor: colors.ground, padding: 8, gap: 8, borderRadius: 10 } },
    text({ color: colors.onGround, fontWeight: "600" }, `${galleryThemeOf(name).label} · ${scheme}`),
    h(View, { style: { flexDirection: "row", gap: 8 } },
      h(View, { style: { width: 130, backgroundColor: colors.sidebar, borderRadius: 8, padding: 8, gap: 6 } },
        h(View, { style: { backgroundColor: colors.controlActive, borderRadius: 6, padding: 6 } }, text({ color: colors.text }, "Roadmap")),
        h(View, { style: { padding: 6 } }, text({ color: colors.textSecondary }, "Release notes")),
        h(View, { style: { padding: 6 } }, text({ color: colors.textMuted }, "Archive"))),
      h(View, { style: { flex: 1, backgroundColor: colors.page, borderRadius: 8, padding: 10, gap: 8 } },
        h(View, { style: { ...edge, backgroundColor: colors.surface, padding: 8, gap: 4 } },
          text({ color: colors.text, fontWeight: "600" }, "Draft the release notes"),
          text({ color: colors.textMuted }, "Two errands, one waiting on you."),
          text({ color: colors.accentText }, "Open the quest")),
        h(View, { style: { alignSelf: "flex-end", backgroundColor: colors.bubbleUser, borderRadius: 8, padding: 8 } },
          text({ color: colors.text }, "Keep it short.")),
        h(View, { style: { flexDirection: "row", gap: 8 } },
          h(View, { style: { ...edge, backgroundColor: colors.canvas, flex: 1, padding: 6 } }, text({ color: colors.placeholder }, "Message")),
          h(View, { style: { backgroundColor: colors.accent, borderRadius: 6, padding: 6, paddingHorizontal: 12 } }, text({ color: colors.onAccent, fontWeight: "600" }, "Send"))),
        h(View, { style: { flexDirection: "row", flexWrap: "wrap", gap: 4 } },
          ...states.map(([label, tone]) => h(View, { key: tone, style: { backgroundColor: colors[`${tone}Soft`], borderRadius: 4, paddingHorizontal: 5, paddingVertical: 2 } },
            text({ color: colors[tone === "violet" ? "violet" : `${tone}Text`], fontSize: 11 }, label)))))),
    h(View, { style: { flexDirection: "row", gap: 3 } },
      ...named.map((token) => h(View, { key: token, style: { flex: 1, gap: 2 } },
        h(View, { style: { backgroundColor: colors[token], height: 26, borderRadius: 4, borderWidth: 1, borderColor: colors.edge } }),
        text({ color: colors.onGround, fontSize: 9 }, token),
        text({ color: colors.onGround, fontSize: 9 }, colors[token])))));
};

const Swatches = () => h(View, { style: { backgroundColor: "#808080", padding: 12, gap: 12 } },
  ...(["DeepNight", "Tide", "Parchment"] as const).map((name) => h(View, { key: name, style: { flexDirection: "row", gap: 12 } },
    h(Window, { name, scheme: "dark" }), h(Window, { name, scheme: "light" }))));

const Gallery = () => {
  const { colors } = useTheme();
  const look = (query.get("look") ?? "Dark") as RealmLook;
  return h(View, { style: { backgroundColor: colors.surface, padding: 14, minHeight: "100vh" } },
    h(RealmAppearanceRows, { look, onChangeLook() {}, onChangeTheme() {}, theme: { _tag: "Classic", name: "One" } }));
};

createRoot(document.getElementById("root")!).render(query.get("view") === "gallery"
  ? h(ThemeProvider, { look: (query.get("look") ?? "Dark") as RealmLook, realmTheme: { _tag: "Classic", name: "One" } }, h(Gallery))
  : h(Swatches));
