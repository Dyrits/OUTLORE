import type { ChannelRequestItem, MissionDetail, MissionId, ThreadId } from "@outlore/contracts";
import { useEffect, useRef, useState } from "react";
import { FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import type { ServiceClient } from "../foundation/client";
import { useStyles } from "../foundation/styles";
import { makeThemedStyles } from "../foundation/theme";
import {
  type ChannelFeedItem,
  channelRequestKeyOf,
  isOpenChannelRequest,
  mergeChannelFeed,
  newestRequestAnnouncementOf,
  outOfViewOpenRequestsOf,
  type RequestBudget,
} from "./channelFeed";
import { ChannelRequestCard, ChannelWaitingBar } from "./channelRequests";
import { EntryView } from "./conversationEntries";
import { ConversationFooter } from "./conversationFooter";
import { ConversationSearchBar } from "./conversationSearchBar";
import type { useThreadConversation } from "./useThreadConversation";

type Navigation = Pick<
  Parameters<typeof EntryView>[0],
  "canOpenAside" | "channel" | "onOpenMission" | "onSelectThread"
>;
type Thread = MissionDetail["thread"];
const ignore = () => {};
type Conversation = ReturnType<typeof useThreadConversation>;

/** The conversation list and its inverted footer, with navigation supplied by the host. */
export function ConversationFeed({
  canRunCommands = true,
  channelRequests = [],
  client,
  conversation,
  isOffline = false,
  onOpenThread,
  onRaiseBudget = ignore,
  thread,
  workspacePath,
  ...navigation
}: Navigation & {
  /** False in conversations with no composer (such as a Ritual's own history thread), hiding the Run button. */
  canRunCommands?: boolean;
  /** Quest and errand request cards merged by time in a channel conversation (ADR 0033). */
  channelRequests?: ReadonlyArray<ChannelRequestItem>;
  client: ServiceClient;
  conversation: Conversation;
  /** Disables channel request buttons while the host connection is down. */
  isOffline?: boolean;
  /** Opens a quest's specific errand when pressing an errand request card header. */
  onOpenThread?: ((missionId: MissionId, threadId: ThreadId) => void) | undefined;
  /** Opens the budget editor a channel request card asks to raise; given wherever there are request cards. */
  onRaiseBudget?: (budget: RequestBudget) => void;
  thread: Thread;
  workspacePath: string | null;
}) {
  const styles = useStyles();
  const local = useLocalStyles();
  const footer = <ConversationFooter draft={conversation.draft} thread={thread} />;
  const hasPendingMessages = conversation.entries.some((entry) => entry._tag === "LiveFooter");
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const feedItems = mergeChannelFeed(conversation.entries, channelRequests);
  const invertedFeed = [...feedItems].reverse();
  const openRequests = channelRequests.filter(isOpenChannelRequest);
  const [viewableKeys, setViewableKeys] = useState<ReadonlySet<string>>(() => new Set());
  const viewabilityConfig = useRef({ itemVisiblePercentThreshold: 10 }).current;
  const onViewableItemsChanged = useRef(
    ({
      viewableItems,
    }: {
      viewableItems: ReadonlyArray<{ readonly isViewable: boolean; readonly item: ChannelFeedItem | null }>;
    }) => {
      const next = new Set<string>();
      for (const token of viewableItems) {
        if (token.isViewable && token.item !== null) next.add(token.item.key);
      }
      setViewableKeys(next);
    },
  ).current;
  const outOfViewRequests = outOfViewOpenRequestsOf(openRequests, viewableKeys);
  const oldestOpen = outOfViewRequests[0] ?? openRequests[0] ?? null;
  const seenRequestKeys = useRef<Set<string> | null>(null);
  const [announcement, setAnnouncement] = useState<{ readonly id: number; readonly text: string } | null>(null);
  useEffect(() => {
    if (seenRequestKeys.current === null) {
      seenRequestKeys.current = new Set(channelRequests.map(channelRequestKeyOf));
      return;
    }
    const nextAnnouncement = newestRequestAnnouncementOf(seenRequestKeys.current, channelRequests);
    for (const item of channelRequests) seenRequestKeys.current.add(channelRequestKeyOf(item));
    if (nextAnnouncement !== null)
      setAnnouncement((current) => ({ id: (current?.id ?? 0) + 1, text: nextAnnouncement }));
  }, [channelRequests]);
  // The list is the controller's own, so Chronicle jumps, follow-after-send, and failed-scroll recovery reach it.
  const sharedListProps = conversation.followNewest.listPropsOf(
    <View>
      {!hasPendingMessages && footer}
      {conversation.terminal.panel}
    </View>,
    invertedFeed,
  );
  return (
    <View style={styles.flex}>
      {conversation.entries.some((entry) => entry._tag === "Message") && (
        <ConversationSearchBar
          entries={conversation.entries}
          onSelect={(match) => {
            if (match !== null || selectedKey !== null) conversation.followNewest.reveal(match?.index ?? null);
            setSelectedKey(match?.key ?? null);
          }}
          selectedKey={selectedKey}
        />
      )}
      <FlatList<ChannelFeedItem>
        {...sharedListProps}
        contentContainerStyle={styles.feed}
        keyboardShouldPersistTaps="handled"
        keyExtractor={(item) => item.key}
        onViewableItemsChanged={onViewableItemsChanged}
        renderItem={({ item }) =>
          item._tag === "ChannelRequest" ? (
            <ChannelRequestCard
              client={client}
              isOffline={isOffline}
              item={item.item}
              onOpenMission={navigation.onOpenMission}
              {...(onOpenThread === undefined ? {} : { onOpenThread })}
              onRaiseBudget={onRaiseBudget}
            />
          ) : item.entry._tag === "LiveFooter" ? (
            footer
          ) : (
            <View>
              <EntryView
                {...navigation}
                client={client}
                entry={item.entry}
                harness={thread.harness}
                onRunCommand={canRunCommands ? conversation.runCommand : null}
                skills={conversation.skills}
                workspacePath={workspacePath}
              />
              {item.key === selectedKey && (
                <View pointerEvents="none" style={[StyleSheet.absoluteFill, local.selected]} />
              )}
            </View>
          )
        }
        style={styles.flex}
        viewabilityConfig={viewabilityConfig}
      />
      {(outOfViewRequests.length > 0 || announcement !== null) && (
        <ChannelWaitingBar
          announcement={announcement?.text ?? null}
          announcementId={announcement?.id ?? 0}
          onJumpToOldest={() => {
            if (oldestOpen === null) return;
            const targetKey = channelRequestKeyOf(oldestOpen);
            const targetIndex = invertedFeed.findIndex((row) => row.key === targetKey);
            if (targetIndex >= 0) conversation.followNewest.revealRow(targetIndex);
          }}
          waitingCount={outOfViewRequests.length}
        />
      )}
    </View>
  );
}

const useLocalStyles = makeThemedStyles((colors) => ({
  selected: { borderColor: colors.accentText, borderRadius: 6, borderWidth: 2 },
}));

/** Explains a turn failure and offers Retry when the thread can take a turn. */
export function ConversationFailure({
  client,
  conversation,
  linkStyle,
  thread,
}: {
  client: ServiceClient;
  conversation: Conversation;
  linkStyle?: Parameters<typeof Text>[0]["style"];
  thread: Thread;
}) {
  const styles = useStyles();
  if (thread.failure == null) return null;
  const isLink = linkStyle !== undefined;
  return (
    <View style={styles.failure}>
      <Text style={styles.error}>The last turn failed: {thread.failure}</Text>
      <Text style={styles.muted}>
        {isLink
          ? "Your next message retries it."
          : "Retry runs it again on the Companion chosen below; your next message retries it too."}
      </Text>
      {(thread.actions.canRetry ??
        (!thread.actions.isInTurn && thread.state !== "Stopped" && thread.blocker === null)) && (
        <Pressable
          accessibilityRole="button"
          onPress={() => conversation.recover(() => client.request({ _tag: "RetryThread", threadId: thread.id }))}
          style={isLink ? null : styles.button}
        >
          <Text style={linkStyle ?? styles.buttonText}>Retry</Text>
        </Pressable>
      )}
    </View>
  );
}
