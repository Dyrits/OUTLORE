import type { MissionId } from "@outlore/contracts";
import { type MutableRefObject, useState } from "react";
import { Platform, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import type { ServiceClient } from "../foundation/client";
import { useHasSidebar } from "../foundation/shellContext";
import { useTheme } from "../foundation/theme";
import { PageHeading } from "../ui/pageHeading";
import { isHovered } from "../ui/pointer";
import { ArchivedWork } from "./archivedWork";
import { ArchiveHistory } from "./archiveHistory";
import { useArchiveStyles } from "./archiveStyles";
import { checkboxSpacePropsOf } from "./panelList/checkboxKeys";

type ArchiveTab = "Archived" | "History";

/** The tab and the search the Archive was left on, kept while the app runs so that Back from a quest finds them. */
export type ArchiveMemory = MutableRefObject<{ search: string; tab: ArchiveTab }>;

const archiveTabIdOf = (name: ArchiveTab) => `archive-tab-${name.toLowerCase()}`;
const archivePanelIdOf = (name: ArchiveTab) => `archive-panel-${name.toLowerCase()}`;

/** Archived outposts, archived quests, and the Realm's Chronicle history share the Archive destination (task 25). */
export function ArchiveScreen({
  client,
  memory,
  onOpen,
}: {
  client: ServiceClient;
  memory: ArchiveMemory;
  onOpen: (id: MissionId) => void;
}) {
  const { colors } = useTheme();
  const local = useArchiveStyles();
  const hasSidebar = useHasSidebar();
  const [tab, setShownTab] = useState(memory.current.tab);
  const [search, setShownSearch] = useState(memory.current.search);
  const setTab = (next: ArchiveTab) => {
    memory.current = { ...memory.current, tab: next };
    setShownTab(next);
  };
  const setSearch = (next: string) => {
    memory.current = { ...memory.current, search: next };
    setShownSearch(next);
  };
  return (
    <ScrollView contentContainerStyle={[local.page, !hasSidebar && local.pageNarrow]} style={local.frame}>
      <PageHeading line="Finished and put-away work. Nothing here is deleted." title={hasSidebar ? "Archive" : null} />
      <View style={local.toolbar}>
        {tab === "Archived" ? (
          <TextInput
            accessibilityLabel="Search archive"
            onChangeText={setSearch}
            placeholder="Search the Archive"
            placeholderTextColor={colors.textMuted}
            style={local.search}
            value={search}
          />
        ) : (
          <View style={local.spacer} />
        )}
        <View accessibilityRole="tablist" style={local.tabs}>
          {(["Archived", "History"] as const).map((name) => {
            const isActive = tab === name;
            return (
              <Pressable
                accessibilityLabel={name}
                accessibilityRole="tab"
                aria-selected={isActive}
                id={archiveTabIdOf(name)}
                key={name}
                onPress={() => setTab(name)}
                {...(Platform.OS === "web" ? { "aria-controls": archivePanelIdOf(name) } : {})}
                {...checkboxSpacePropsOf(() => setTab(name))}
                style={(state) => [
                  local.tab,
                  isActive && local.tabActive,
                  !isActive && isHovered(state) && local.hovered,
                ]}
              >
                <Text style={[local.tabText, isActive && local.tabTextActive]}>{name}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>
      <View
        accessibilityRole="tabpanel"
        id={archivePanelIdOf(tab)}
        style={local.panel}
        {...(Platform.OS === "web" ? { "aria-labelledby": archiveTabIdOf(tab) } : {})}
      >
        {tab === "History" ? (
          <ArchiveHistory client={client} onOpen={onOpen} />
        ) : (
          <ArchivedWork client={client} onOpen={onOpen} search={search} />
        )}
      </View>
    </ScrollView>
  );
}
