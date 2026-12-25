import type { MissionDetail, MissionId, Tier } from "@outlore/contracts";
import type { ReactNode } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import type { ServiceClient } from "../foundation/client";
import { effortLabel, modelLabelOf, shortAgoOf } from "../foundation/formatting";
import { listedMissions } from "../foundation/queries";
import { fontSizes, makeThemedStyles, stateLabels, useTheme } from "../foundation/theme";
import { useServiceQuery } from "../foundation/useServiceQuery";
import { QuestOutpost } from "../quests/questOutpost";
import { useRealmListing } from "../realms";
import { handCursor, isHovered } from "../ui/pointer";
import { radioGroupKeysOf, radioTabStopOf } from "../ui/radioKeys";
import { StateMark } from "../ui/stateMarks";
import { recentQuestsOf, tierCardsOf } from "./newQuestRules";

/**
 * Room around the message box for a new quest's screen, which scrolls when it is short. `aboveTheBox` rests on the
 * box; `alone` sits in the middle of all the room over a narrow window's box.
 */
export function NewQuestRoom({ children, place }: { children: ReactNode; place?: "aboveTheBox" | "alone" }) {
  const local = useIntroStyles();
  return (
    <ScrollView
      contentContainerStyle={[
        local.room,
        place === "aboveTheBox" && local.roomAbove,
        place === "alone" && local.roomAlone,
      ]}
      keyboardShouldPersistTaps="handled"
    >
      {children}
    </ScrollView>
  );
}

/** The question a new quest opens on, and the Outpost it is in, which pressing changes. */
export function NewQuestHeading({ client, mission }: { client: ServiceClient; mission: MissionDetail["mission"] }) {
  const local = useIntroStyles();
  const place = mission.workspaceName ?? "the Borderlands";
  return (
    <View style={local.heading}>
      <Text accessibilityRole="header" style={local.question}>
        What should this quest do?
      </Text>
      <QuestOutpost
        client={client}
        mission={mission}
        renderRow={(onPress) => (
          <Pressable
            accessibilityLabel={`In ${place}. Move this quest`}
            accessibilityRole="button"
            onPress={onPress}
            style={(state) => [local.place, handCursor, (state.pressed || isHovered(state)) && local.pressed]}
          >
            <Text numberOfLines={1} style={local.placeText}>
              In {place} ▾
            </Text>
          </Pressable>
        )}
      />
    </View>
  );
}

/** Below the heading: the three tiers to run the quest on, then the Outpost's recent quests. */
export function NewQuestChoices({
  client,
  current,
  mission,
  onChoose,
  onOpenMission,
}: {
  client: ServiceClient;
  /** The stack the quest runs on, or null while its backups are unread. */
  current: Tier | null;
  mission: MissionDetail["mission"];
  onChoose: (card: { readonly name: string; readonly tier: Tier }) => void;
  onOpenMission: (missionId: MissionId) => void;
}) {
  const local = useIntroStyles();
  const { colors } = useTheme();
  const { data: settings } = useServiceQuery(client, { _tag: "ReadSettings" });
  const { data: listing } = useRealmListing(client, listedMissions);
  const tiers = settings === null ? [] : tierCardsOf(settings, current);
  const recent = recentQuestsOf(listing?.missions ?? [], mission.id, mission.workspaceId);
  const now = Date.now();
  return (
    <View style={local.choices}>
      {tiers.length > 0 && (
        <View
          accessibilityLabel="Companion tiers"
          accessibilityRole="radiogroup"
          style={local.tiers}
          {...radioGroupKeysOf(tiers, onChoose)}
        >
          {tiers.map((card, index) => (
            <Pressable
              accessibilityLabel={`${card.name}, ${modelLabelOf(card.tier.model)}, ${effortLabel(card.tier.effort)}. ${card.hint}`}
              accessibilityRole="radio"
              accessibilityState={{ checked: card.isChosen }}
              aria-checked={card.isChosen}
              key={card.name}
              onPress={() => onChoose(card)}
              style={(state) => [
                local.tier,
                handCursor,
                (state.pressed || isHovered(state)) && local.pressed,
                card.isChosen && local.tierChosen,
              ]}
              {...radioTabStopOf(
                index,
                tiers.findIndex(({ isChosen }) => isChosen),
              )}
            >
              <Text numberOfLines={1} style={local.tierName}>
                {card.name}
              </Text>
              <Text numberOfLines={1} style={local.tierModel}>
                {modelLabelOf(card.tier.model)} · {effortLabel(card.tier.effort)}
              </Text>
              <Text style={local.tierHint}>{card.hint}</Text>
            </Pressable>
          ))}
        </View>
      )}
      {recent.length > 0 && (
        <View style={local.recent}>
          <Text style={local.recentTitle}>Recent in {mission.workspaceName ?? "the Borderlands"}</Text>
          {recent.map((quest) => (
            <Pressable
              accessibilityLabel={`${quest.title}, ${stateLabels[quest.state]}`}
              accessibilityRole="button"
              key={quest.id}
              onPress={() => onOpenMission(quest.id)}
              style={(state) => [local.quest, handCursor, (state.pressed || isHovered(state)) && local.pressed]}
            >
              <StateMark state={quest.state} />
              <Text numberOfLines={1} style={local.questTitle}>
                {quest.title}
              </Text>
              <Text style={[local.age, { color: colors.textMuted }]}>{shortAgoOf(quest.lastActivityAt, now)}</Text>
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}

const useIntroStyles = makeThemedStyles((colors, { fonts, radii }) => ({
  age: { fontFamily: fonts.sans, fontSize: fontSizes.xs },
  choices: { alignSelf: "center", gap: 20, maxWidth: 680, paddingVertical: 16, width: "100%" },
  heading: { alignItems: "center", gap: 8, paddingHorizontal: 16 },
  place: { borderRadius: radii.pill, paddingHorizontal: 12, paddingVertical: 6 },
  placeText: { color: colors.textSecondary, fontFamily: fonts.sans, fontSize: fontSizes.md },
  pressed: { backgroundColor: colors.controlHover },
  quest: {
    alignItems: "center",
    borderRadius: radii.md,
    flexDirection: "row",
    gap: 10,
    minHeight: 36,
    paddingHorizontal: 10,
  },
  question: {
    color: colors.text,
    fontFamily: fonts.sans,
    fontSize: fontSizes.title,
    fontWeight: "600",
    textAlign: "center",
  },
  questTitle: { color: colors.text, flex: 1, fontFamily: fonts.sans, fontSize: fontSizes.base },
  recent: { gap: 2 },
  recentTitle: {
    color: colors.textSecondary,
    fontFamily: fonts.sans,
    fontSize: fontSizes.sm,
    fontWeight: "600",
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  room: { paddingHorizontal: 12 },
  roomAbove: { flexGrow: 1, justifyContent: "flex-end", paddingBottom: 8 },
  roomAlone: { flexGrow: 1, justifyContent: "center", paddingVertical: 16 },
  tier: {
    borderColor: colors.border,
    borderRadius: radii.lg,
    borderWidth: 1,
    flexBasis: 180,
    flexGrow: 1,
    gap: 2,
    padding: 12,
  },
  tierChosen: { backgroundColor: colors.accentSoft, borderColor: colors.accent },
  tierHint: { color: colors.textMuted, fontFamily: fonts.sans, fontSize: fontSizes.sm, lineHeight: 18 },
  tierModel: { color: colors.textSecondary, fontFamily: fonts.sans, fontSize: fontSizes.sm },
  tierName: { color: colors.text, fontFamily: fonts.sans, fontSize: fontSizes.base, fontWeight: "600" },
  tiers: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
}));
