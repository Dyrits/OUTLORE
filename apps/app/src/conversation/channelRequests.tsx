import type { ChannelRequestItem, MissionId, ThreadId } from "@outlore/contracts";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { BudgetStopCard } from "../editors/budgets";
import { messageOf, type ServiceClient } from "../foundation/client";
import { useStyles } from "../foundation/styles";
import { makeThemedStyles } from "../foundation/theme";
import { QuestionCard, QuestionLine } from "../ui/questions";
import { type RequestBudget, requestBudgetOf, requestOriginLabelOf, waitingButtonLabelOf } from "./channelFeed";
import { SuggestionAnswersOff } from "./suggestionParts";
import { SuggestionCard, SuggestionLine } from "./suggestions";
import { ChatterNotices } from "./threadActions";

/** Renders one quest or errand request record inside a channel conversation, reusing the shared quest cards. */
export function ChannelRequestCard({
  client,
  isOffline,
  item,
  onOpenMission,
  onOpenThread,
  onRaiseBudget,
}: {
  client: ServiceClient;
  /** Disables action buttons while the host connection is down. */
  isOffline: boolean;
  item: ChannelRequestItem;
  onOpenMission: (missionId: MissionId) => void;
  onOpenThread?: (missionId: MissionId, threadId: ThreadId) => void;
  /** Opens the budget editor over the channel. */
  onRaiseBudget: (budget: RequestBudget) => void;
}) {
  const styles = useStyles();
  const local = useLocalStyles();
  const [retryError, setRetryError] = useState<string | null>(null);
  const openOrigin = () => {
    if (onOpenThread !== undefined) onOpenThread(item.missionId, item.threadId);
    else onOpenMission(item.missionId);
  };
  const header = (
    <Pressable accessibilityRole="button" onPress={openOrigin} style={local.origin}>
      <Text numberOfLines={1} style={[styles.muted, styles.link]}>
        {requestOriginLabelOf(item)}
      </Text>
    </Pressable>
  );

  if (item._tag === "Question") {
    return (
      <View style={local.cardWrap}>
        {header}
        {item.question.outcome === null ? (
          <QuestionCard client={client} isDisabled={isOffline} question={item.question} />
        ) : (
          <QuestionLine question={item.question} />
        )}
      </View>
    );
  }

  if (item._tag === "Suggestion") {
    return (
      <View pointerEvents={isOffline ? "none" : "auto"} style={[local.cardWrap, isOffline && local.offline]}>
        {header}
        {item.suggestion.outcome === null ? (
          <SuggestionAnswersOff.Provider value={isOffline}>
            <SuggestionCard canOpenAside={item.errandTitle === null} client={client} suggestion={item.suggestion} />
          </SuggestionAnswersOff.Provider>
        ) : (
          <SuggestionLine
            onOpenMission={onOpenMission}
            onSelectThread={(threadId) =>
              onOpenThread !== undefined ? onOpenThread(item.missionId, threadId) : onOpenMission(item.missionId)
            }
            suggestion={item.suggestion}
          />
        )}
      </View>
    );
  }

  if (item._tag === "BudgetStop") {
    return (
      <View pointerEvents={isOffline ? "none" : "auto"} style={[local.cardWrap, isOffline && local.offline]}>
        {header}
        <BudgetStopCard
          client={client}
          isDisabled={isOffline}
          onRaise={() => onRaiseBudget(requestBudgetOf(item))}
          stop={item.budgetStop}
        />
      </View>
    );
  }

  if (item._tag === "ChatterHold") {
    return (
      <View pointerEvents={isOffline ? "none" : "auto"} style={[local.cardWrap, isOffline && local.offline]}>
        {header}
        <ChatterNotices client={client} isDisabled={isOffline} notices={[item.chatter]} />
      </View>
    );
  }

  return (
    <View style={local.cardWrap}>
      {header}
      <View style={styles.failure}>
        <Text style={styles.error}>The last turn failed: {item.failure ?? "Unknown error"}</Text>
        <Pressable
          accessibilityState={{ disabled: isOffline }}
          disabled={isOffline}
          onPress={() => {
            client.request({ _tag: "RetryThread", threadId: item.threadId }).then(
              () => setRetryError(null),
              (reason) => setRetryError(messageOf(reason)),
            );
          }}
          style={isOffline && local.offline}
        >
          <Text style={styles.link}>Retry</Text>
        </Pressable>
        {retryError !== null && <Text style={styles.error}>{retryError}</Text>}
      </View>
    </View>
  );
}

/** Foot bar showing `<n> waiting` to jump to the oldest open request and announcing new arrivals to screen readers. */
export function ChannelWaitingBar({
  announcement,
  announcementId = 0,
  onJumpToOldest,
  waitingCount,
}: {
  announcement: string | null;
  /** Changes with every arrival, so a repeated text is announced again. */
  announcementId?: number;
  onJumpToOldest: () => void;
  waitingCount: number;
}) {
  const styles = useStyles();
  const local = useLocalStyles();
  return (
    <View style={local.bar}>
      <View accessibilityLiveRegion="polite" style={local.srOnly}>
        {announcement !== null && <Text key={announcementId}>{announcement}</Text>}
      </View>
      {waitingCount > 0 && (
        <Pressable accessibilityRole="button" onPress={onJumpToOldest} style={local.waitingButton}>
          <Text style={styles.link}>{waitingButtonLabelOf(waitingCount)}</Text>
        </Pressable>
      )}
    </View>
  );
}

const useLocalStyles = makeThemedStyles((colors, { radii }) => ({
  bar: { alignItems: "center", paddingVertical: 4 },
  cardWrap: { gap: 4 },
  offline: { opacity: 0.45 },
  origin: { alignSelf: "flex-start" },
  srOnly: { height: 1, opacity: 0, overflow: "hidden", position: "absolute", width: 1 },
  waitingButton: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.pill,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
}));
