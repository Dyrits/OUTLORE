import type { InboxRow, MissionId, ThreadId } from "@outlore/contracts";
import { Pressable, ScrollView, Text, View } from "react-native";
import type { ChronicleTarget } from "../conversation/chronicleTarget";
import { useBarClearance } from "../foundation/barClearance";
import type { ServiceClient } from "../foundation/client";
import { agoOf } from "../foundation/formatting";
import { listedMissions } from "../foundation/queries";
import { useStyles } from "../foundation/styles";
import { fontSizes, makeThemedStyles, outlineOf, useTheme } from "../foundation/theme";
import { useServiceQuery } from "../foundation/useServiceQuery";
import { useRealmListing, useRealms } from "../realms";
import { Button } from "../ui/button";
import { handCursor, isHovered } from "../ui/pointer";
import { inboxDestinationOf, inboxLabelOf } from "./inboxRules";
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
    age: { color: colors.textMuted, fontFamily: fonts.sans, fontSize: fontSizes.xs },
    body: { flex: 1, gap: 2, minWidth: 0 },
    content: { gap: 10, maxWidth: 720, padding: 20, width: "100%" },
    empty: { color: colors.textMuted, fontFamily: fonts.sans, fontSize: fontSizes.base, paddingVertical: 16 },
    heading: { color: colors.text, fontFamily: fonts.sans, fontSize: fontSizes.xl, fontWeight: "700" },
    label: { color: colors.textSecondary, fontFamily: fonts.sans, fontSize: fontSizes.sm },
    list: { gap: 6 },
    page: { alignItems: "center", backgroundColor: colors.page, flex: 1 },
    row: {
      ...outline,
      alignItems: "center",
      backgroundColor: colors.canvas,
      borderRadius: radii.lg,
      flexDirection: "row",
      gap: 12,
      paddingHorizontal: 14,
      paddingVertical: 10,
    },
    title: { color: colors.text, fontFamily: fonts.sans, fontSize: fontSizes.base, fontWeight: "600" },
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
    <View style={local.page}>
      <ScrollView contentContainerStyle={[local.content, barClearance]}>
        <Text style={local.heading}>Inbox</Text>
        {error !== null && (
          <View style={styles.inlineRow}>
            <Text accessibilityRole="alert" style={styles.error}>
              {error}
            </Text>
            <Button label="Retry" onPress={refresh} />
          </View>
        )}
        {data === null && error === null && <Text style={styles.muted}>Loading Inbox…</Text>}
        {data !== null && rows.length === 0 && <Text style={local.empty}>Nothing needs you.</Text>}
        {rows.length > 0 && (
          <View style={local.list}>
            {rows.map((row) => {
              const outpostName =
                row.outpostId === null ? "Borderlands" : (outpostsById.get(row.outpostId)?.name ?? "Outpost");
              const label = inboxLabelOf(row);
              return (
                <Pressable
                  accessibilityLabel={`${row.title}, ${label}`}
                  accessibilityRole="button"
                  key={`${row.kind}:${row.threadId}:${row.questionId ?? row.suggestionId ?? row.messageId ?? ""}`}
                  onPress={() => openRow(row)}
                  style={(state) => [
                    local.row,
                    handCursor,
                    isHovered(state) && { backgroundColor: colors.controlHover },
                  ]}
                >
                  <View style={local.body}>
                    <Text numberOfLines={1} style={local.title}>
                      {row.title}
                    </Text>
                    <Text numberOfLines={1} style={local.label}>
                      {label} · {outpostName}
                    </Text>
                  </View>
                  <Text style={local.age}>{agoOf(row.at, now)}</Text>
                </Pressable>
              );
            })}
          </View>
        )}
      </ScrollView>
    </View>
  );
}
