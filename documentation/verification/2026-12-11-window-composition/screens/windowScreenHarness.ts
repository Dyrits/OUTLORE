import { createElement } from "react";
import { vi } from "vitest";
import { SidebarShown } from "../../src/foundation/shellContext";
import { AppScreen, type Navigation } from "../../src/shell/appScreen";
import type { Location } from "../../src/shell/location";
import { windowViewOf } from "../../src/shell/windowView";
import { locations } from "../fixtures/windowLocations";

// Proof only: reproduce.sh copies this into apps/app/test/shell. It replaces modules, which the repository's tests do
// not do, to see what the screens mount and park.

// Hoisted with the mocks, which run before anything the file declares.
const probe = vi.hoisted(() => async (name: string) => {
  const { probeOf } = await import("../fixtures/screenProbes");
  return probeOf(name);
});

vi.mock("react-native", async () => {
  const { ProbeView } = await import("../fixtures/screenProbes");
  return { StyleSheet: { create: <Styles>(styles: Styles) => styles }, View: ProbeView };
});
vi.mock("../../src/shell/columns", async () => ({ ColumnHost: await probe("ColumnHost") }));
vi.mock("../../src/shell/channelPane", async () => ({ ChannelPane: await probe("ChannelPane") }));
vi.mock("../../src/conversation/conversation", async () => ({ Conversation: await probe("Conversation") }));
vi.mock("../../src/conversation/guildmaster", async () => ({ ChroniclerConversation: await probe("Chronicler") }));
vi.mock("../../src/editors/permissions", async () => ({ PermissionsScreen: await probe("Permissions") }));
vi.mock("../../src/lore/lore", async () => ({ LoreScreen: await probe("Lore") }));
vi.mock("../../src/rituals/ritualFormScreen", async () => ({ RitualFormScreen: await probe("RitualForm") }));
vi.mock("../../src/settings/settings", async () => ({ SettingsScreen: await probe("Settings") }));
vi.mock("../../src/usage", async () => ({ UsageScreen: await probe("Usage") }));
vi.mock("../../src/shell/archivePage", async () => ({ ArchiveScreen: await probe("Archive") }));
vi.mock("../../src/shell/chronicleActivity", async () => ({ ChronicleActivity: await probe("Chronicle") }));
vi.mock("../../src/shell/homeScreen", async () => ({ HomeScreen: await probe("Home") }));
vi.mock("../../src/shell/inboxPage", async () => ({ InboxPage: await probe("Inbox") }));
vi.mock("../../src/shell/phoneErrandStarter", async () => ({ PhoneErrandStarter: await probe("ErrandStarter") }));
vi.mock("../../src/shell/useHomeChannel", () => ({ useHomeChannel: () => ({ id: "home", name: "Home" }) }));
vi.mock("../../src/shell/headerScope", async () => {
  const { ActiveContext } = await import("../fixtures/screenProbes");
  const { createElement: create } = await import("react");
  return {
    HeaderScope: ({ children, isActive }: { children?: import("react").ReactNode; isActive: boolean }) =>
      create(ActiveContext.Provider, { value: isActive }, children),
  };
});

const idle = () => {};
const navigation: Navigation = {
  backFromQuest: idle,
  closeRitualForm: idle,
  goTo: idle,
  openChannel: idle,
  openMission: idle,
  openParent: idle,
  openThread: idle,
  selectMission: idle,
  selectThread: idle,
  setErrandStarter: idle,
  setPermissions: idle,
  setSettingsSection: idle,
  showDetails: idle,
};

const views = new Map<Location, ReturnType<typeof windowViewOf>>();
const client = {} as Parameters<typeof AppScreen>[0]["client"];

/** The screen of a location in a wide or a narrow window. */
export const screenOf = (name: string, isWide: boolean) => {
  const location = locations[name];
  if (location === undefined) throw new Error(`No location named ${name}`);
  const view = views.get(location) ?? windowViewOf(location);
  views.set(location, view);
  return createElement(
    SidebarShown.Provider,
    { value: isWide },
    createElement(AppScreen, { client, navigation, view }),
  );
};
