import type { InboxRow, MissionId, ThreadId } from "@outlore/contracts";
import { useState } from "react";
import { ScrollView, Text, useWindowDimensions, View } from "react-native";
import type { ChronicleTarget } from "../conversation/chronicleTarget";
import { useBarClearance } from "../foundation/barClearance";
import type { ServiceClient } from "../foundation/client";
import { listedMissions } from "../foundation/queries";
import { useStyles } from "../foundation/styles";
import { useTheme } from "../foundation/theme";
import { useServiceQuery } from "../foundation/useServiceQuery";
import { useRealmListing, useRealms } from "../realms";
import { Button } from "../ui/button";
import { SettingsIcon } from "../ui/settingsIcons";
import { InboxPreview } from "./inboxPreview";
import { InboxRowView } from "./inboxRowView";
import {
  type InboxSelection,
  inboxDestinationOf,
  inboxRowKeyOf,
  inboxSectionsOf,
  inboxSummaryOf,
  isMailboxWidth,
  selectedInboxRowOf,
  selectionOf,
} from "./inboxRules";
import { useInboxStyles } from "./inboxStyles";
import type { OutpostListing } from "./questTree";

/** Props for the wide window's Inbox destination (task 24). */
export type InboxPageProps = {
  readonly client: ServiceClient;
  readonly onOpenChannel: (outpost: OutpostListing | null, target: ChronicleTarget | null) => void;
  readonly onOpenMission: (missionId: MissionId, target: ChronicleTarget | null) => void;
  readonly onOpenThread: (missionId: MissionId, threadId: ThreadId, target: ChronicleTarget | null) => void;
};

/**
 * Lists everything waiting on the owner in the active Realm. In a wide window it is a mailbox: the list on the left and,
 * on the right, the conversation of the selected row (a quest, an errand, or a channel) to read and answer in place; in a
 * narrow one pressing a row opens its exact quest, errand, or channel.
 */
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

  const { width: windowWidth } = useWindowDimensions();
  const isMailbox = isMailboxWidth(windowWidth);
  // The selection keeps its row, so reading a conversation (which marks it read and so takes its row out of the Inbox)
  // does not close it under the owner.
  const [selection, setSelection] = useState<InboxSelection<InboxRow> | null>(null);
  const selected = selectedInboxRowOf(rows, isMailbox ? selection : null);
  const outpostNameOf = (row: InboxRow) =>
    row.outpostId === null ? "Borderlands" : (outpostsById.get(row.outpostId)?.name ?? "Outpost");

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

  const list = (
    <View style={isMailbox ? local.columnMailbox : local.column}>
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
                isSelected={selected !== null && inboxRowKeyOf(selected) === inboxRowKeyOf(row)}
                key={inboxRowKeyOf(row)}
                now={now}
                onPress={() => (isMailbox ? setSelection(selectionOf(row)) : openRow(row))}
                outpostName={outpostNameOf(row)}
                row={row}
              />
            ))}
          </View>
        </View>
      ))}
    </View>
  );

  if (!isMailbox)
    return (
      <ScrollView contentContainerStyle={[local.scrollContent, barClearance]} style={local.page}>
        {list}
      </ScrollView>
    );
  return (
    <View style={local.mailbox}>
      <ScrollView contentContainerStyle={[local.scrollContent, barClearance]} style={local.listPane}>
        {list}
      </ScrollView>
      <View aria-label="Inbox preview" style={local.preview}>
        {selected === null ? (
          <View style={local.previewPrompt}>
            <Text style={local.previewPromptText}>Select a conversation to read and reply here.</Text>
          </View>
        ) : (
          <InboxPreview
            client={client}
            key={selection?.key ?? ""}
            onOpenMission={(missionId) => onOpenMission(missionId, null)}
            onOpenRow={() => openRow(selected)}
            onOpenThread={(missionId, threadId) => onOpenThread(missionId, threadId, null)}
            outpostName={outpostNameOf(selected)}
            row={selected}
          />
        )}
      </View>
    </View>
  );
}
