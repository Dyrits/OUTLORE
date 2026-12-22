import type { GuildmasterPlace, MessageId, MissionId, ThreadId, Viewing, WorkspaceId } from "@outlore/contracts";
import { type ReactNode, useContext, useEffect, useRef, useState } from "react";
import { Text, View } from "react-native";
import { BudgetStopCard } from "../editors/budgets";
import { newRequestId, type ServiceClient } from "../foundation/client";
import { companionLabelOf, harnessLabels } from "../foundation/formatting";
import { HostMenuContext } from "../foundation/hostContext";
import { outpostMarkOf } from "../foundation/outpostMark";
import { allMissions } from "../foundation/queries";
import { useStyles } from "../foundation/styles";
import { useServiceQuery } from "../foundation/useServiceQuery";
import {
  borderlandsStartRefusalOf,
  creationRealmIdOf,
  realmPlacementOf,
  useOpenInStartingRealm,
  useRealms,
} from "../realms";
import { useStartAndOpenQuest } from "../shell/useStartAndOpenQuest";
import { Composer } from "../ui/controls";
import { ChannelHeader, ChroniclerHeader, OutpostNote } from "./chroniclerHeader";
import { useChroniclerStyles } from "./chroniclerStyles";
import { ChronicleTargetContext, matchesThread } from "./chronicleTarget";
import { type CompanionsTab, CompanionsTabLayout } from "./companionsTabLayout";
import { ConversationFailure, ConversationFeed } from "./conversationFeed";
import { QueuedMessageTray } from "./queuedMessageTray";
import { RepliesProvider } from "./replies";
import { findNewlyAnchoredQuest } from "./replyLineLabels";
import { useChannelBudgets } from "./useChannelBudgets";
import { useShownThreadsRead } from "./useShownThreadsRead";
import { useThreadConversation } from "./useThreadConversation";

/** The loaded Chronicle or outpost-channel chat: its header, notices, feed, and composer. */
export function ChroniclerChat({
  alternateBody,
  channel,
  chrome,
  client,
  companions,
  onBack,
  onOpenMission,
  onOpenThread,
  onOutpost,
  onRevealTarget,
  place,
  outpostPath,
  tabs,
  viewing,
}: {
  alternateBody?: ReactNode;
  channel?: { id: WorkspaceId | null; name: string } | undefined;
  chrome: ReactNode;
  client: ServiceClient;
  companions?: CompanionsTab | undefined;
  onBack?: (() => void) | undefined;
  onOpenMission: (id: MissionId) => void;
  onOpenThread?: ((missionId: MissionId, threadId: ThreadId) => void) | undefined;
  onOutpost: (path: string | null) => void;
  onRevealTarget?: (() => void) | undefined;
  place: GuildmasterPlace;
  outpostPath: string | null;
  tabs?: ReactNode;
  viewing: Viewing;
}) {
  const styles = useStyles();
  const local = useChroniclerStyles();
  const realms = useRealms();
  const { startAndOpen } = useStartAndOpenQuest(client);
  const openInStartingRealm = useOpenInStartingRealm();
  const { data: known } = useServiceQuery(client, allMissions);
  const outposts = known?.workspaces ?? [];
  // An outpost tied to no folder has a null path too, so no path chosen matches none of them (CHG-0161).
  const outpost =
    channel === undefined
      ? (outposts.find((candidate) => outpostPath !== null && candidate.path === outpostPath) ?? null)
      : (outposts.find((candidate) => candidate.id === channel.id) ?? null);
  const path = outpost?.path ?? null;
  const { data: detail, error } = useServiceQuery(client, {
    _tag: "ReadMission",
    missionId: place.missionId,
    threadId: null,
  });
  // The channel's conversation is read once it is what the pane shows (CHG-0569), not behind another of its tabs.
  const isConversationShown = detail !== null && alternateBody === undefined && companions?.isSelected !== true;
  useShownThreadsRead(client, [place.threadId], isConversationShown, detail);
  const activeRealmId = detail?.mission.realmId ?? realms.activeRealmId;
  const { data: channelRequestsView, error: channelRequestsError } = useServiceQuery(
    client,
    channel === undefined || activeRealmId === null
      ? null
      : { _tag: "ReadChannelRequests", outpostId: channel.id, realmId: activeRealmId },
  );
  const channelRequests = channelRequestsView?.items ?? [];
  const hostMenu = useContext(HostMenuContext);
  const [hasLinkFailure, setHasLinkFailure] = useState(() => client.failure !== null);
  useEffect(() => {
    const sync = () => setHasLinkFailure(client.failure !== null);
    sync();
    const stopFailure = client.subscribeFailure(sync);
    const stopOpen = client.subscribeOpen(sync);
    return () => {
      stopFailure();
      stopOpen();
    };
  }, [client]);
  const isOffline =
    error !== null || channelRequestsError !== null || hasLinkFailure || hostMenu?.isActiveReachable === false;
  const target = useContext(ChronicleTargetContext);
  const matchingTarget = target !== null && matchesThread(target, place.threadId, true) ? target : null;
  useEffect(() => {
    if (matchingTarget !== null) onRevealTarget?.();
  }, [matchingTarget, onRevealTarget]);
  const conversation = useThreadConversation(
    client,
    detail,
    place.threadId,
    path,
    { isChronicler: true, outpostPath: path, viewing },
    undefined,
    matchingTarget,
  );
  const { draft, skills, terminal, actionError, entries, act, anchors, hasLoadedAnchors } = conversation;
  // Auto-open a quest pane when the outpost channel Companion opens a new quest directly under a message.
  const seenAnchors = useRef<Set<ThreadId> | null>(null);
  useEffect(() => {
    if (channel === undefined || !hasLoadedAnchors) return;
    if (seenAnchors.current === null) {
      seenAnchors.current = new Set(anchors.map((anchor) => anchor.threadId));
      return;
    }
    const opened = findNewlyAnchoredQuest(anchors, seenAnchors.current);
    for (const anchor of anchors) seenAnchors.current.add(anchor.threadId);
    if (opened !== null) onOpenMission(opened.missionId);
  }, [anchors, channel, hasLoadedAnchors, onOpenMission]);
  const budgets = useChannelBudgets(client, place.missionId);
  if (detail === null) {
    return (
      <View style={local.page}>
        {onBack !== undefined && <ChannelHeader name={channel?.name} onBack={onBack} />}
        <Text style={styles.muted}>{error ?? "Opening the conversation…"}</Text>
      </View>
    );
  }
  if (budgets.screen !== null) return budgets.screen;
  const { thread } = detail;
  // A Reply in the Chronicle opens an empty quest hung from the message, which Chronicler hears of as one it opened (conversation panes).
  const startReply = (message: { id: MessageId; text: string }) => {
    const existing = anchors.find((anchor) => anchor.messageId === message.id);
    if (existing !== undefined) {
      onOpenMission(existing.missionId);
      return;
    }
    // A Reply with no Outpost opens a Borderlands quest, which waits as any other does for the Realm to be known.
    const refusal = outpost === null ? borderlandsStartRefusalOf(realms) : null;
    if (refusal !== null) realms.rereadRealms();
    const creation =
      refusal !== null
        ? Promise.reject(new Error(refusal))
        : client.request({
            _tag: "ReplyToMessage",
            accountId: thread.accountId,
            effort: thread.effort,
            harness: thread.harness,
            messageId: message.id,
            model: thread.model,
            ...(outpost === null ? {} : { outpostPath: outpost.path }),
            ...realmPlacementOf(creationRealmIdOf(realms)),
            requestId: newRequestId(),
          });
    void act(openInStartingRealm(creation, (started) => onOpenMission(started.missionId)));
  };
  const { canResume, canStop } = thread.actions;
  const mark =
    channel === undefined
      ? thread.state
      : outpostMarkOf(
          (known?.missions ?? [])
            .filter((mission) => mission.workspaceId === channel.id)
            .map((mission) => mission.state),
        );
  return (
    <RepliesProvider value={{ start: startReply }}>
      <View style={local.page}>
        <ChroniclerHeader
          canResume={canResume}
          channel={channel}
          chrome={chrome}
          mark={mark}
          onBack={onBack}
          onNewQuest={() => {
            if (channel === undefined) return;
            void act(startAndOpen(channel.id, { open: onOpenMission }));
          }}
          onResume={() => void act(client.request({ _tag: "ResumeThread", threadId: thread.id }))}
        />
        {tabs}
        {detail.budgetStop !== null && (
          <BudgetStopCard client={client} onRaise={budgets.raiseOwn} stop={detail.budgetStop} />
        )}
        {actionError !== null && <Text style={styles.error}>{actionError}</Text>}
        <ConversationFailure client={client} conversation={conversation} linkStyle={local.link} thread={thread} />
        {channel === undefined && (
          <Text numberOfLines={1} style={local.sub}>
            {harnessLabels[thread.harness]} · {companionLabelOf(thread.harness, null, thread.model)}
          </Text>
        )}
        {alternateBody !== undefined && <View style={local.body}>{alternateBody}</View>}
        <View style={alternateBody !== undefined ? local.hidden : local.chat}>
          <CompanionsTabLayout
            client={client}
            companions={companions}
            composer={(accessory) => (
              <>
                {channel === undefined && outpost !== null && (
                  <OutpostNote name={outpost.name} onClear={() => onOutpost(null)} />
                )}
                <QueuedMessageTray
                  isInTurn={thread.actions.isInTurn}
                  messages={conversation.pendingMessages}
                  onEdit={conversation.editQueued}
                  onInterrupt={conversation.interrupt}
                  onRemove={conversation.removeQueued}
                  onSteer={conversation.steer}
                  onUnsteer={conversation.unsteer}
                />
                <Composer
                  draftKey={channel === undefined ? "chronicler" : place.threadId}
                  hasContent={terminal.hasContent}
                  {...(terminal.onBang === null ? {} : { onBang: terminal.onBang })}
                  accessory={accessory}
                  attachments={{ client, refusal: conversation.refusal }}
                  dictation={{ client }}
                  mentions={{ client, workspacePath: outpost?.path ?? null }}
                  onSend={conversation.send}
                  {...(canStop ? { onStop: conversation.stop } : {})}
                  placeholder={conversation.placeholder}
                  skills={skills}
                />
              </>
            )}
            conversation={conversation}
            feed={
              entries.length === 0 && channelRequests.length === 0 && draft === "" && terminal.panel === null ? (
                <View style={local.empty}>
                  <Text style={local.emptyTitle}>Say what you need.</Text>
                  <Text style={local.emptyText}>
                    It looks for a quest that already covers it and offers to continue that one, or proposes a new quest
                    for you to open.
                  </Text>
                </View>
              ) : (
                <ConversationFeed
                  channel={channel}
                  channelRequests={channelRequests}
                  client={client}
                  conversation={conversation}
                  isOffline={isOffline}
                  onOpenMission={onOpenMission}
                  {...(onOpenThread === undefined ? {} : { onOpenThread })}
                  onRaiseBudget={budgets.raiseRequest}
                  onSelectThread={() => {}}
                  thread={thread}
                  workspacePath={outpost?.path ?? null}
                />
              )
            }
            isChronicler
            thread={thread}
          />
        </View>
      </View>
    </RepliesProvider>
  );
}
