import type { MissionId, OutpostArchivePreview } from "@outlore/contracts";
import { type MutableRefObject, useMemo, useState } from "react";
import { Platform, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import type { ServiceClient } from "../foundation/client";
import { agoOf } from "../foundation/formatting";
import { useStyles } from "../foundation/styles";
import { fontSizes, makeThemedStyles, outlineOf, useTheme } from "../foundation/theme";
import { useServiceQuery } from "../foundation/useServiceQuery";
import { matchingArchivedOutpostsOf } from "../outposts/outpostArchive";
import { OutpostRecoveryModal } from "../outposts/outpostRecoveryModal";
import { MissionCard } from "../quests/board";
import { ArchivedRealms } from "../realmManagement";
import { isInRealm, useRealms } from "../realms";
import { Button } from "../ui/button";
import { handCursor, isHovered } from "../ui/pointer";
import { chroniclePhrases, historyOf } from "./chronicleFeed";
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
  const styles = useStyles();
  const local = useLocalStyles();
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
  const request = { _tag: "ListMissions", isArchived: true, search, state: null, workspaceId: null } as const;
  const { activeRealmId } = useRealms();
  const { data: archived, error, refresh } = useServiceQuery(client, tab === "Archived" ? request : null);
  const chronicle = useServiceQuery(
    client,
    tab === "History" ? { _tag: "ReadChronicle", realmId: activeRealmId } : null,
  );
  const data = useMemo(
    () =>
      archived === null
        ? null
        : { ...archived, missions: archived.missions.filter((mission) => isInRealm(mission, activeRealmId)) },
    [activeRealmId, archived],
  );
  const outposts = useServiceQuery(client, tab === "Archived" ? { _tag: "ListArchivedOutposts" } : null);
  const [restoring, setRestoring] = useState<OutpostArchivePreview | null>(null);
  const shown = matchingArchivedOutpostsOf(
    (outposts.data ?? []).filter((preview) => isInRealm(preview.outpost, activeRealmId)),
    search,
  );
  const now = Date.now();
  const historyDays = useMemo(() => historyOf(chronicle.data ?? [], now), [chronicle.data, now]);
  return (
    <View style={local.page}>
      <ScrollView contentContainerStyle={local.content}>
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
                  handCursor,
                  isActive && { backgroundColor: colors.controlActive },
                  !isActive && isHovered(state) && { backgroundColor: colors.controlHover },
                ]}
              >
                <Text style={[local.tabText, isActive && local.tabTextActive]}>{name}</Text>
              </Pressable>
            );
          })}
        </View>
        {tab === "History" ? (
          <View
            accessibilityRole="tabpanel"
            id={archivePanelIdOf("History")}
            style={local.history}
            {...(Platform.OS === "web" ? { "aria-labelledby": archiveTabIdOf("History") } : {})}
          >
            {chronicle.error !== null && (
              <View style={styles.inlineRow}>
                <Text accessibilityRole="alert" style={styles.error}>
                  {chronicle.error}
                </Text>
                <Button label="Retry" onPress={chronicle.refresh} />
              </View>
            )}
            {chronicle.data === null && chronicle.error === null && <Text style={styles.muted}>Loading history…</Text>}
            {chronicle.data !== null && historyDays.length === 0 && <Text style={styles.muted}>No history yet.</Text>}
            {historyDays.map((day) => (
              <View key={day.heading} style={local.day}>
                <Text style={styles.title}>{day.heading}</Text>
                {day.items.map((item) => (
                  <Pressable
                    accessibilityLabel={`${chroniclePhrases[item.kind]} ${item.title}`}
                    accessibilityRole={item.missionId === null ? "none" : "button"}
                    disabled={item.missionId === null}
                    key={item.id}
                    onPress={() => {
                      if (item.missionId !== null) onOpen(item.missionId);
                    }}
                    style={(state) => [
                      local.historyRow,
                      item.missionId !== null && handCursor,
                      item.missionId !== null && isHovered(state) && { backgroundColor: colors.controlHover },
                    ]}
                  >
                    <View style={styles.flex}>
                      <Text style={styles.body}>{item.title}</Text>
                      <Text style={styles.muted}>{chroniclePhrases[item.kind]}</Text>
                    </View>
                    <Text style={styles.muted}>{agoOf(item.at, now)}</Text>
                  </Pressable>
                ))}
              </View>
            ))}
          </View>
        ) : (
          <View
            accessibilityRole="tabpanel"
            id={archivePanelIdOf("Archived")}
            style={local.history}
            {...(Platform.OS === "web" ? { "aria-labelledby": archiveTabIdOf("Archived") } : {})}
          >
            <TextInput
              accessibilityLabel="Search archive"
              onChangeText={setSearch}
              placeholder="Search the Archive"
              placeholderTextColor={colors.textMuted}
              style={styles.input}
              value={search}
            />
            {(error ?? outposts.error) !== null && (
              <View style={styles.inlineRow}>
                <Text accessibilityRole="alert" style={styles.error}>
                  {error ?? outposts.error}
                </Text>
                <Button
                  label="Retry"
                  onPress={() => {
                    refresh();
                    outposts.refresh();
                  }}
                />
              </View>
            )}
            {(data === null || outposts.data === null) && error === null && outposts.error === null && (
              <Text style={styles.muted}>Loading the Archive…</Text>
            )}
            {shown.length > 0 && <Text style={styles.title}>Outposts</Text>}
            {shown.map((preview) => (
              <View key={preview.outpost.id} style={local.outpost}>
                <View style={styles.flex}>
                  <Text style={styles.body}>{preview.outpost.name}</Text>
                  <Text style={styles.muted}>
                    {preview.questCount} quests · {preview.loreCount} lore entries
                  </Text>
                  <Text style={styles.muted}>{preview.outpost.path ?? "Tied to no folder"}</Text>
                </View>
                <Button label="Restore" onPress={() => setRestoring(preview)} />
              </View>
            ))}
            {(data?.missions.length ?? 0) > 0 && (
              <>
                <Text style={styles.title}>Quests</Text>
                <Text style={styles.muted}>
                  A quest in an archived outpost can continue once that outpost is restored.
                </Text>
                <View style={local.quests}>
                  {data?.missions.map((mission) => (
                    <View key={mission.id} style={local.quest}>
                      <MissionCard
                        client={client}
                        column={null}
                        mission={mission}
                        onOpen={() => onOpen(mission.id)}
                        onOpenQuest={() => onOpen(mission.id)}
                      />
                    </View>
                  ))}
                </View>
              </>
            )}
            {/* Archived Realms belong to the host, not one Realm, so the Archive lists every one of them. */}
            <ArchivedRealms client={client} search={search} />
            {data !== null && outposts.data !== null && shown.length === 0 && data.missions.length === 0 && (
              <Text style={styles.muted}>
                {search.trim() === "" ? "No archived outposts or quests." : "No matching outposts or quests."}
              </Text>
            )}
          </View>
        )}
      </ScrollView>
      {restoring !== null && (
        <OutpostRecoveryModal
          client={client}
          initial={restoring}
          onCancel={() => setRestoring(null)}
          onRecovered={() => setRestoring(null)}
          proposed={null}
        />
      )}
    </View>
  );
}

const useLocalStyles = makeThemedStyles((colors, { fonts, outlineWidth, radii }) => {
  const outline = outlineOf(colors, outlineWidth);
  return {
    content: { gap: 18, paddingHorizontal: 28, paddingVertical: 20 },
    day: { gap: 8 },
    history: { gap: 16 },
    historyRow: {
      ...outline,
      alignItems: "center",
      borderRadius: radii.md,
      flexDirection: "row",
      gap: 12,
      paddingHorizontal: 14,
      paddingVertical: 10,
    },
    outpost: { ...outline, alignItems: "center", borderRadius: radii.md, flexDirection: "row", gap: 16, padding: 16 },
    page: { backgroundColor: colors.page, flex: 1 },
    quest: { maxWidth: "100%", width: 360 },
    quests: { alignItems: "flex-start", flexDirection: "row", flexWrap: "wrap", gap: 16 },
    tab: { borderRadius: radii.md, paddingHorizontal: 12, paddingVertical: 6 },
    tabs: { alignSelf: "flex-start", flexDirection: "row", gap: 4 },
    tabText: { color: colors.textSecondary, fontFamily: fonts.sans, fontSize: fontSizes.sm, fontWeight: "500" },
    tabTextActive: { color: colors.text, fontWeight: "600" },
  };
});
