import { type MissionId, type ThreadId, WorkspaceId } from "@outlore/contracts";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Path } from "react-native-svg";
import { paneGutter } from "../../conversation/paneTabs";
import type { ServiceClient } from "../../foundation/client";
import { inOutpostOf } from "../../foundation/outpostFilter";
import { allMissions } from "../../foundation/queries";
import { useStyles } from "../../foundation/styles";
import { makeThemedStyles, useTheme } from "../../foundation/theme";
import { useServiceQuery } from "../../foundation/useServiceQuery";
import { HeaderIcon } from "../../ui/questHeaderButtons";
import { ChannelHistory } from "../channelHistory";
import { ChannelRituals } from "../channelRituals";
import { OutpostSection } from "../outpostSection";
import { BackButton } from "./backButton";

/** A section of a channel's details; only an Outpost has one about itself. */
export type ChannelSection = "History" | "Outpost" | "Rituals";

/** The panel's Details while no quest is open: the channel's Rituals, History and Outpost, each one press away. */
export function ChannelDetails({
  client,
  onOpenMission,
  onOpenThread,
  onSection,
  outpostId,
  section,
}: {
  readonly client: ServiceClient;
  readonly onOpenMission: (id: MissionId) => void;
  readonly onOpenThread: (missionId: MissionId, threadId: ThreadId) => void;
  /** Opens a section, or goes back to the list of them. */
  readonly onSection: (section: ChannelSection | null) => void;
  readonly outpostId: string | null;
  /** The section open, which the stage keeps so that a quest opened from it does not lose the place. */
  readonly section: ChannelSection | null;
}) {
  const styles = useStyles();
  const local = useLocalStyles();
  const { colors } = useTheme();
  const id = outpostId === null ? null : WorkspaceId.make(outpostId);
  const { data } = useServiceQuery(client, allMissions);
  const outpost = data?.workspaces.find((each) => each.id === id) ?? null;
  const [isLoreOpen, setLoreOpen] = useState(false);
  const sections: ReadonlyArray<ChannelSection> =
    outpost === null ? ["Rituals", "History"] : ["Rituals", "History", "Outpost"];

  if (section === null)
    return (
      <ScrollView contentContainerStyle={layout.list}>
        {sections.map((name) => (
          <Pressable
            accessibilityRole="button"
            key={name}
            onPress={() => onSection(name)}
            style={({ pressed }) => [local.row, pressed && local.rowPressed]}
          >
            <Text style={local.name}>{name}</Text>
            <HeaderIcon color={colors.textMuted}>
              <Path d="M9 6l6 6-6 6" />
            </HeaderIcon>
          </Pressable>
        ))}
      </ScrollView>
    );
  return (
    <View style={layout.section}>
      {/* The lore has a way back and a title of its own, in place of the section's. */}
      {!(section === "Outpost" && isLoreOpen) && (
        <View style={layout.head}>
          <BackButton label="Back to the details" onPress={() => onSection(null)} />
          <Text accessibilityRole="header" style={styles.paneTitle}>
            {section}
          </Text>
        </View>
      )}
      {section === "Rituals" ? (
        <ChannelRituals client={client} onOpen={onOpenMission} outpostId={id} />
      ) : section === "History" ? (
        <ChannelHistory client={client} onOpen={onOpenMission} onOpenThread={onOpenThread} outpostId={id} />
      ) : outpost === null ? null : (
        <OutpostSection
          client={client}
          isLoreOpen={isLoreOpen}
          missions={inOutpostOf(data?.missions ?? [], outpost.id, "Quest")}
          onLore={setLoreOpen}
          onOpenMission={onOpenMission}
          outpost={outpost}
        />
      )}
    </View>
  );
}

const layout = StyleSheet.create({
  head: { alignItems: "center", flexDirection: "row", gap: 8 },
  list: { paddingHorizontal: paneGutter, paddingVertical: 8 },
  section: { flex: 1, gap: 8, paddingHorizontal: paneGutter, paddingTop: 8 },
});

const useLocalStyles = makeThemedStyles((colors, { fonts, radii }) => ({
  name: { color: colors.text, fontFamily: fonts.sans, fontSize: 14 },
  row: {
    alignItems: "center",
    borderRadius: radii.sm,
    flexDirection: "row",
    justifyContent: "space-between",
    minHeight: 40,
    paddingHorizontal: 8,
  },
  rowPressed: { backgroundColor: colors.controlHover },
}));
