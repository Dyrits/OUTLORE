import type { InboxRow, MissionId, ThreadId } from "@outlore/contracts";
import { ScrollView, Text, View } from "react-native";
import type { ChronicleTarget } from "../conversation/chronicleTarget";
import { useBarClearance } from "../foundation/barClearance";
import type { ServiceClient } from "../foundation/client";
import { listedMissions } from "../foundation/queries";
import { useStyles } from "../foundation/styles";
import { fontSizes, makeThemedStyles, outlineOf, useTheme } from "../foundation/theme";
import { useServiceQuery } from "../foundation/useServiceQuery";
import { useRealmListing, useRealms } from "../realms";
import { Button } from "../ui/button";
import { SettingsIcon } from "../ui/settingsIcons";
import { InboxRowView } from "./inboxRowView";
import { inboxDestinationOf, inboxSectionsOf, inboxSummaryOf } from "./inboxRules";
import type { OutpostListing } from "./questTree";

/** Props for the wide window's Inbox destination (task 24). */
export type InboxPageProps = {
  readonly client: ServiceClient;
  readonly onOpenChannel: (outpost: OutpostListing | null, target: ChronicleTarget | null) => void;
  readonly onOpenMission: (missionId: MissionId, target: ChronicleTarget | null) => void;
  readonly onOpenThread: (missionId: MissionId, threadId: ThreadId, target: ChronicleTarget | null) => void;
};

const useInboxStyles = makeThemedStyles((colors, { fonts, outlineWidth, radii }) => {
  const outline = outlineOf(colors, outlineWidth);
  return {
    column: { alignSelf: "center", gap: 24, maxWidth: 680, width: "100%" },
    empty: {
      ...outline,
      alignItems: "center",
      backgroundColor: colors.canvas,
      borderRadius: radii.lg,
      gap: 8,
      paddingHorizontal: 28,
      paddingVertical: 40,
    },
    emptyHint: {
      color: colors.textMuted,
      fontFamily: fonts.sans,
      fontSize: fontSizes.sm,
      lineHeight: 18,
      maxWidth: 360,
      textAlign: "center",
    },
    emptyTitle: { color: colors.text, fontFamily: fonts.sans, fontSize: fontSizes.base, fontWeight: "600" },
    errorCard: {
      alignItems: "center",
      backgroundColor: colors.dangerSoft,
      borderColor: colors.dangerText,
      borderRadius: radii.lg,
      borderWidth: 1,
      flexDirection: "row",
      gap: 12,
      justifyContent: "space-between",
      paddingHorizontal: 16,
      paddingVertical: 12,
    },
    header: {
      alignItems: "baseline",
      borderBottomColor: colors.border,
      borderBottomWidth: 1,
      flexDirection: "row",
      gap: 12,
      justifyContent: "space-between",
      paddingBottom: 14,
    },
    heading: {
      color: colors.text,
      fontFamily: fonts.sans,
      fontSize: fontSizes.title,
      fontWeight: "600",
      lineHeight: 28,
    },
    page: { backgroundColor: colors.page, flex: 1 },
    scrollContent: { flexGrow: 1, paddingHorizontal: 28, paddingVertical: 28 },
    section: { gap: 8 },
    sectionCard: {
      ...outline,
      backgroundColor: colors.canvas,
      borderRadius: radii.lg,
      overflow: "hidden",
    },
    sectionCount: { color: colors.textMuted, fontFamily: fonts.sans, fontSize: fontSizes.xs, fontWeight: "500" },
    sectionHeader: { alignItems: "baseline", flexDirection: "row", gap: 8, paddingHorizontal: 2 },
    sectionTitle: { color: colors.textSecondary, fontFamily: fonts.sans, fontSize: fontSizes.sm, fontWeight: "600" },
    summary: { color: colors.textMuted, fontFamily: fonts.sans, fontSize: fontSizes.sm },
  };
});

/** Lists everything waiting on the owner in the active Realm; pressing a row opens its exact quest, errand, or channel. */
export function InboxPage({ client, onOpenChannel, onOpenMission, onOpenThread }: InboxPageProps) {
  const { colors } = useTheme();
  const styles = useStyles();
  const local = useInboxStyles();
  const barClearance = useBarClearance();
  const { activeRealmId } = useRealms();
  const { data, error, refresh } = useServiceQuery(client, { _tag: "ReadInbox", realmId: activeRealmId });
  const { data: listing } = useRealmListing(client, listedMissions);
  const outpostsById = new Map((listing?.workspaces ?? []).map((outpost) => [outpost.id, outpost]));
  const rows = data?.rows ?? [];
  const sections = inboxSectionsOf(rows);
  const summary = inboxSummaryOf(rows);
  const now = Date.now();

  const openRow = (row: InboxRow) => {
    const destination = inboxDestinationOf(row);
    if (destination.kind === "channel") {
      const outpost =
        destination.outpostId === null
          ? null
          : { id: destination.outpostId, name: outpostsById.get(destination.outpostId)?.name ?? row.title };
      onOpenChannel(outpost, destination.target);
      return;
    }
    if (destination.kind === "quest") {
      onOpenMission(destination.missionId, destination.target);
      return;
    }
    onOpenThread(destination.missionId, destination.threadId, destination.target);
  };

  return (
    <ScrollView contentContainerStyle={[local.scrollContent, barClearance]} style={local.page}>
      <View style={local.column}>
        <View style={local.header}>
          <Text accessibilityRole="header" style={local.heading}>
            Inbox
          </Text>
          {summary !== null && <Text style={local.summary}>{summary}</Text>}
        </View>
        {error !== null && (
          <View style={local.errorCard}>
            <Text accessibilityRole="alert" style={styles.error}>
              {error}
            </Text>
            <Button label="Retry" onPress={refresh} />
          </View>
        )}
        {data === null && error === null && <Text style={styles.muted}>Loading Inbox…</Text>}
        {data !== null && rows.length === 0 && (
          <View style={local.empty}>
            <SettingsIcon name="scroll" size={24} tint={colors.textMuted} />
            <Text style={local.emptyTitle}>Nothing needs you.</Text>
            <Text style={local.emptyHint}>What needs you and unread messages in this Realm appear here.</Text>
          </View>
        )}
        {sections.map((section) => (
          <View key={section.kind} style={local.section}>
            <View style={local.sectionHeader}>
              <Text style={local.sectionTitle}>{section.title}</Text>
              <Text style={local.sectionCount}>{section.rows.length}</Text>
            </View>
            <View style={local.sectionCard}>
              {section.rows.map((row, index) => (
                <InboxRowView
                  isFirst={index === 0}
                  key={`${row.kind}:${row.threadId}:${row.questionId ?? row.suggestionId ?? row.messageId ?? ""}`}
                  now={now}
                  onPress={() => openRow(row)}
                  outpostName={
                    row.outpostId === null ? "Borderlands" : (outpostsById.get(row.outpostId)?.name ?? "Outpost")
                  }
                  row={row}
                />
              ))}
            </View>
          </View>
        ))}
      </View>
    </ScrollView>
  );
}
