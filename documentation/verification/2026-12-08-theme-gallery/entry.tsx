// The theme gallery on the three surfaces that offer it, drawn with the app's own components and no host.
// `?view=rows|create|settings|workshop&look=Dark|Light|System&theme=One`; built by build.ts, driven by drive.cjs.
import type { RealmLook, RealmTheme } from "@outlore/contracts";
import { createElement as h, useState } from "react";
import { createRoot } from "react-dom/client";
import { View } from "react-native";
import { ThemeProvider, useTheme } from "app-source/foundation/theme";
import { CreateRealmModal } from "app-source/realmManagement/createRealmModal";
import { RealmAppearanceRows } from "app-source/realms/appearance/realmAppearanceRows";
import { LookCard } from "app-source/settings/lookCard";
import { RealmAppearanceCard } from "app-source/settings/realmAppearanceCard";

const query = new URLSearchParams(location.search);
const look = (query.get("look") ?? "Dark") as RealmLook;
const first: RealmTheme = { _tag: "Classic", name: (query.get("theme") ?? "One") as RealmTheme["name"] };
const view = query.get("view") ?? "rows";
const sent: unknown[] = [];
(window as any).__sent = sent;
const client: any = { hostId: null, request: async (request: unknown) => (sent.push(request), null), subscribe: () => () => {} };
const realm: any = { id: "other", look, name: "Lab", theme: first };

const Page = ({ children }: any) => {
  const { colors } = useTheme();
  return h(View, { style: { backgroundColor: colors.page, padding: 12, minHeight: "100vh", gap: 12 } }, children);
};

const Rows = () => {
  const [theme, setTheme] = useState(first);
  const [chosenLook, setLook] = useState(look);
  return h(ThemeProvider, { look: chosenLook, realmTheme: theme },
    h(Page, null, h(Surface, null, h(RealmAppearanceRows, { look: chosenLook, onChangeLook: setLook, onChangeTheme: setTheme, theme }))));
};
const Surface = ({ children }: any) => {
  const { colors } = useTheme();
  return h(View, { style: { backgroundColor: colors.surface, borderColor: colors.edge, borderWidth: 1, borderRadius: 8, padding: 12, gap: 12 } }, children);
};

const views: Record<string, () => unknown> = {
  create: () => h(ThemeProvider, null, h(Page, null,
    h(CreateRealmModal, { client: null, connectionFailure: null, hostId: null, hosts: [{ key: "local", label: "This computer", name: "This computer" }], onAddHost() {}, onCancel() {}, onChooseHost() {} }))),
  rows: () => h(Rows),
  settings: () => h(ThemeProvider, null, h(Page, null, h(RealmAppearanceCard, { client, realm }))),
  workshop: () => h(ThemeProvider, null, h(Page, null, h(LookCard))),
};
createRoot(document.getElementById("root")!).render(views[view]!() as any);
