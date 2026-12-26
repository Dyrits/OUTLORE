import type { MissionDetail, ThreadId } from "@outlore/contracts";
import { type ReactNode, useState } from "react";
import { Pressable, Text, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import type { ServiceClient } from "../foundation/client";
import { fontSizes, makeThemedStyles, useTheme } from "../foundation/theme";
import { useServiceQuery } from "../foundation/useServiceQuery";
import { Group } from "../quests/panelRows";
import { BottomSheet } from "../ui/bottomSheet";
import { errandIconPath } from "../ui/composerIcons";
import { RowIcon } from "../ui/rowIcons";
import { ContextCard } from "./contextCard";
import { errandsChipOf } from "./questHeadingRules";
import { ThreadCompanions } from "./threadCompanions";
import { ThreadTree } from "./threadTree";

function Chip({ icon, label, onPress }: { icon: ReactNode; label: string; onPress: () => void }) {
  const local = useLocalStyles();
  return (
    <Pressable
      accessibilityRole="button"
      hitSlop={4}
      onPress={onPress}
      style={({ pressed }) => [local.chip, pressed && local.chipPressed]}
    >
      {icon}
      <Text numberOfLines={1} style={local.chipText}>
        {label}
      </Text>
    </Pressable>
  );
}

function CompanionsSheet({
  client,
  detail,
  onClose,
}: {
  client: ServiceClient;
  detail: MissionDetail;
  onClose: () => void;
}) {
  const local = useLocalStyles();
  const { data: panel, error } = useServiceQuery(client, { _tag: "ReadThreadPanel", threadId: detail.thread.id });
  return (
    <BottomSheet onClose={onClose} title="Companions">
      {error !== null && (
        <Text accessibilityRole="alert" style={local.error}>
          {error}
        </Text>
      )}
      <Group label="This thread runs on">
        <ThreadCompanions panel={panel} thread={detail.thread} />
      </Group>
      <ContextCard panel={panel} />
    </BottomSheet>
  );
}

/**
 * The chips under a narrow window's heading: the quest's errands, its details, and what the thread runs on. Errands and
 * Companions open a sheet from the foot of the window; Details opens the quest's panel.
 */
export function PhoneQuestBar({
  client,
  detail,
  isErrandsOpenInitially,
  onDetails,
  onNewErrand,
  onSelect,
  shouldShowAgentThreads,
}: {
  client: ServiceClient;
  detail: MissionDetail;
  isErrandsOpenInitially: boolean;
  onDetails: () => void;
  onNewErrand?: (() => void) | undefined;
  onSelect: (threadId: ThreadId) => void;
  shouldShowAgentThreads: boolean;
}) {
  const { colors } = useTheme();
  const local = useLocalStyles();
  const errands = errandsChipOf(detail.threads);
  const [sheet, setSheet] = useState<"Errands" | "Companions" | null>(
    isErrandsOpenInitially && errands !== null ? "Errands" : null,
  );
  const close = () => setSheet(null);
  return (
    <View style={local.bar}>
      {errands !== null && (
        <Chip
          icon={
            <Svg
              fill="none"
              height={16}
              stroke={colors.textSecondary}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={1.6}
              viewBox="0 0 20 20"
              width={16}
            >
              <Path d={errandIconPath} />
            </Svg>
          }
          label={errands}
          onPress={() => setSheet("Errands")}
        />
      )}
      <Chip icon={<RowIcon name="book" tint={colors.textSecondary} />} label="Details" onPress={onDetails} />
      <Chip
        icon={<RowIcon name="account" tint={colors.textSecondary} />}
        label="Companions"
        onPress={() => setSheet("Companions")}
      />
      {sheet === "Errands" && (
        <BottomSheet onClose={close} title="Errands">
          <ThreadTree
            onSelect={(threadId) => {
              close();
              onSelect(threadId);
            }}
            selectedId={detail.thread.id}
            shouldShowAgentThreads={shouldShowAgentThreads}
            threads={detail.threads}
          />
          {onNewErrand !== undefined && (
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                close();
                onNewErrand();
              }}
              style={({ pressed }) => [local.newErrand, pressed && local.chipPressed]}
            >
              <Text style={local.chipText}>New errand</Text>
            </Pressable>
          )}
        </BottomSheet>
      )}
      {sheet === "Companions" && <CompanionsSheet client={client} detail={detail} onClose={close} />}
    </View>
  );
}

const useLocalStyles = makeThemedStyles((colors, { fonts, radii }) => ({
  bar: { borderBottomWidth: 1, borderColor: colors.border, flexDirection: "row", gap: 8, paddingBottom: 8 },
  chip: {
    alignItems: "center",
    borderColor: colors.borderStrong,
    borderRadius: radii.pill,
    borderWidth: 1,
    flexDirection: "row",
    flexShrink: 1,
    gap: 6,
    height: 36,
    paddingHorizontal: 12,
  },
  chipPressed: { backgroundColor: colors.controlHover },
  chipText: { color: colors.text, fontFamily: fonts.sans, fontSize: fontSizes.md, fontWeight: "600" },
  error: { color: colors.dangerText, fontFamily: fonts.sans, fontSize: fontSizes.sm },
  newErrand: {
    alignItems: "center",
    borderColor: colors.borderStrong,
    borderRadius: radii.xl,
    borderWidth: 1,
    height: 44,
    justifyContent: "center",
  },
}));
