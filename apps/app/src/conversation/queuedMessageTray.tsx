import type { Message, MessageId } from "@outlore/contracts";
import { useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { useStyles } from "../foundation/styles";
import { useTheme } from "../foundation/theme";
import { useOwnerAction } from "../foundation/useOwnerAction";
import { ChevronIcon, QueueIcon } from "../ui/composerIcons";
import { QueuedMessageRow } from "./queuedMessageRow";
import { useQueuedMessageStyles } from "./queuedMessageStyles";
import { clearableMessageIdsOf, traySummaryOf } from "./queuedMessages";

/**
 * Stacked tray of pending owner messages above the composer (option B).
 * Each row is numbered in delivery order and offers Delete, Edit, a Steer toggle, and Interrupt.
 */
export function QueuedMessageTray({
  isInTurn,
  messages,
  onEdit,
  onInterrupt,
  onRemove,
  onSteer,
  onUnsteer,
}: {
  isInTurn: boolean;
  messages: ReadonlyArray<Message>;
  onEdit: (messageId: MessageId, text: string) => Promise<unknown>;
  onInterrupt: () => Promise<unknown>;
  onRemove: (messageId: MessageId) => Promise<unknown>;
  onSteer: (messageId: MessageId) => Promise<unknown>;
  onUnsteer: (messageId: MessageId) => Promise<unknown>;
}) {
  const shared = useStyles();
  const { colors } = useTheme();
  const local = useQueuedMessageStyles();
  const [isCollapsed, setIsCollapsed] = useState(false);
  const clearing = useOwnerAction();
  if (messages.length === 0) return null;
  const clearableIds = clearableMessageIdsOf(messages);
  // Every message is tried; the first refusal is the one shown.
  const clearAll = () =>
    clearing.run(async () => {
      const refusals: Array<unknown> = [];
      for (const messageId of clearableIds) await onRemove(messageId).catch((reason) => refusals.push(reason));
      if (refusals.length > 0) throw refusals[0];
    });
  return (
    <View style={local.tray}>
      <View style={local.header}>
        <Pressable
          accessibilityLabel={isCollapsed ? "Expand queued messages" : "Collapse queued messages"}
          accessibilityRole="button"
          accessibilityState={{ expanded: !isCollapsed }}
          aria-expanded={!isCollapsed}
          onPress={() => setIsCollapsed((current) => !current)}
          style={local.headerToggle}
        >
          <ChevronIcon isExpanded={!isCollapsed} tint={colors.textMuted} />
          <QueueIcon tint={colors.textMuted} />
          <Text style={local.headerText}>{traySummaryOf(messages)}</Text>
        </Pressable>
        <View style={shared.flex} />
        {clearableIds.length > 0 && (
          <Pressable
            accessibilityLabel="Clear all queued messages"
            accessibilityRole="button"
            disabled={clearing.isPending}
            onPress={() => void clearAll()}
          >
            <Text style={[local.clearAll, clearing.isPending && local.disabled]}>Clear all</Text>
          </Pressable>
        )}
      </View>
      {clearing.error !== null && (
        <View style={local.trayError}>
          <Text accessibilityRole="alert" style={shared.error}>
            {clearing.error}
          </Text>
        </View>
      )}
      {!isCollapsed && (
        <ScrollView style={local.list}>
          {messages.map((message, index) => (
            <QueuedMessageRow
              isInTurn={isInTurn}
              key={message.id}
              message={message}
              onEdit={onEdit}
              onInterrupt={onInterrupt}
              onRemove={onRemove}
              onSteer={onSteer}
              onUnsteer={onUnsteer}
              position={index + 1}
            />
          ))}
        </ScrollView>
      )}
    </View>
  );
}
