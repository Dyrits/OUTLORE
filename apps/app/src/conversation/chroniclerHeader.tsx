import type { MissionState, WorkspaceId } from "@outlore/contracts";
import type { ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import { useStyles } from "../foundation/styles";
import { useTheme } from "../foundation/theme";
import { ChipIcon } from "../ui/chips";
import { NewQuestButton } from "../ui/questHeaderButtons";
import { useChroniclerStyles } from "./chroniclerStyles";
import { headerIconTarget, MobileHeader } from "./mobileHeader";

/** Narrow-window header for a channel, with its back button and optional actions. */
export function ChannelHeader({
  actions = null,
  name,
  onBack,
}: {
  actions?: ReactNode;
  name?: string | undefined;
  onBack: () => void;
}) {
  const styles = useStyles();
  const local = useChroniclerStyles();
  return (
    <MobileHeader
      actions={actions}
      onBack={onBack}
      title={
        <Text numberOfLines={1} style={[styles.paneTitle, local.mobileTitle]}>
          {name}
        </Text>
      }
    />
  );
}

/** Header for a loaded channel chat, switching between the narrow top bar and wide pane header. */
export function ChroniclerHeader({
  canResume,
  channel,
  chrome,
  mark,
  onBack,
  onNewQuest,
  onResume,
  path = null,
}: {
  canResume: boolean;
  channel: { id: WorkspaceId | null; name: string };
  /** The Outpost's folder, drawn beside its name in a wide window; null for the Borderlands or no folder. */
  path?: string | null;
  chrome: ReactNode;
  mark: MissionState | null;
  onBack?: (() => void) | undefined;
  onNewQuest: () => void;
  onResume: () => void;
}) {
  const styles = useStyles();
  const local = useChroniclerStyles();
  const { colors, stateTones } = useTheme();
  if (onBack !== undefined) {
    return (
      <ChannelHeader
        actions={
          <>
            {/* A new quest starts empty in this outpost, or in the Borderlands, and opens at once. */}
            <NewQuestButton onPress={onNewQuest} style={headerIconTarget} />
            {canResume && (
              <Pressable accessibilityRole="button" onPress={onResume}>
                <Text style={local.link}>Resume</Text>
              </Pressable>
            )}
          </>
        }
        name={channel.name}
        onBack={onBack}
      />
    );
  }
  return (
    <View style={styles.header}>
      <View style={{ alignItems: "center", height: 26, justifyContent: "center", width: 26 }}>
        <ChipIcon
          color={mark === null ? colors.textMuted : stateTones[mark].color}
          kind={channel.id === null ? "borderlands" : "outpost"}
          size={22}
        />
      </View>
      <View style={local.titleLine}>
        <Text numberOfLines={1} style={[styles.paneTitle, local.name]}>
          {channel.name}
        </Text>
        {path !== null && (
          <Text numberOfLines={1} style={[styles.muted, local.path]}>
            {path}
          </Text>
        )}
      </View>
      {chrome}
      {canResume && (
        <Pressable onPress={onResume}>
          <Text style={local.link}>Resume</Text>
        </Pressable>
      )}
    </View>
  );
}
