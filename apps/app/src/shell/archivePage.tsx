import type { MissionId, OutpostArchivePreview } from "@outlore/contracts";
import { useMemo, useState } from "react";
import { ScrollView, Text, TextInput, View } from "react-native";
import { useBarClearance } from "../foundation/barClearance";
import type { ServiceClient } from "../foundation/client";
import { useStyles } from "../foundation/styles";
import { makeThemedStyles, outlineOf, radii, useTheme } from "../foundation/theme";
import { useServiceQuery } from "../foundation/useServiceQuery";
import { matchingArchivedOutpostsOf } from "../outposts/outpostArchive";
import { OutpostRecoveryModal } from "../outposts/outpostRecoveryModal";
import { MissionCard } from "../quests/board";
import { ArchivedRealms } from "../realmManagement";
import { isInRealm, useRealms } from "../realms";
import { Button } from "../ui/button";

/** Archived outposts, including empty ones, and archived quests remain recoverable from the same destination. */
export function ArchiveScreen({ client, onOpen }: { client: ServiceClient; onOpen: (id: MissionId) => void }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const local = useLocalStyles();
  const [search, setSearch] = useState("");
  const request = { _tag: "ListMissions", isArchived: true, search, state: null, workspaceId: null } as const;
  const { activeRealmId } = useRealms();
  const { data: archived, error, refresh } = useServiceQuery(client, request);
  const data = useMemo(
    () =>
      archived === null
        ? null
        : { ...archived, missions: archived.missions.filter((mission) => isInRealm(mission, activeRealmId)) },
    [activeRealmId, archived],
  );
  const outposts = useServiceQuery(client, { _tag: "ListArchivedOutposts" });
  const [restoring, setRestoring] = useState<OutpostArchivePreview | null>(null);
  const barClearance = useBarClearance();
  const shown = matchingArchivedOutpostsOf(
    (outposts.data ?? []).filter((preview) => isInRealm(preview.outpost, activeRealmId)),
    search,
  );
  return (
    <View style={local.page}>
      <ScrollView contentContainerStyle={[local.content, barClearance]}>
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
            <Text style={styles.muted}>A quest in an archived outpost can continue once that outpost is restored.</Text>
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

const useLocalStyles = makeThemedStyles((colors) => {
  const outline = outlineOf(colors);
  return {
    content: { gap: 18, paddingHorizontal: 28, paddingVertical: 20 },
    outpost: { ...outline, alignItems: "center", borderRadius: radii.md, flexDirection: "row", gap: 16, padding: 16 },
    page: { backgroundColor: colors.page, flex: 1 },
    quest: { maxWidth: "100%", width: 360 },
    quests: { alignItems: "flex-start", flexDirection: "row", flexWrap: "wrap", gap: 16 },
  };
});
