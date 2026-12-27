import type { Ritual, RitualId, RitualRunState } from "@outlore/contracts";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { messageOf, type ServiceClient } from "../foundation/client";
import { harnessLabels, modelLabelOf } from "../foundation/formatting";
import type { Palette } from "../foundation/palettes";
import { useStyles } from "../foundation/styles";
import { useTheme } from "../foundation/theme";
import { useOwnerAction } from "../foundation/useOwnerAction";
import { Toggle } from "../ui/controls";
import { nextRunLabelOf, runStateLabels, scheduleLabelOf } from "./ritualLabels";
import { deleteRitualConfirm, deleteRitualLoss, deleteRitualQuestion } from "./ritualRow";
import { type RitualStyles, useRitualStyles } from "./ritualStyles";

const runStateColorsOf = (colors: Palette): Record<RitualRunState, string> => ({
  Done: colors.successText,
  Failed: colors.dangerText,
  Interrupted: colors.textMuted,
  Underway: colors.underwayText,
});

/** Why a Ritual of an archived outpost stays off and cannot run. */
export const outpostArchivedNotice = "Outpost archived: restore it to switch this Ritual on.";

/**
 * Switches a Ritual on or off. The switch writes every field back, so it writes them as the host has them now, not as
 * this window last read them: an edit saved elsewhere meanwhile is kept.
 */
export const setRitualOn = async (client: ServiceClient, ritual: Ritual, isOn: boolean) => {
  const latest = await client.request({ _tag: "ReadRitual", missionId: ritual.missionId });
  if (latest === null) throw new Error("This Ritual is no longer available.");
  await client.request({
    _tag: "UpdateRitual",
    fallbacks: latest.fallbacks,
    instruction: latest.instruction,
    isOn,
    primary: latest.primary,
    ritualId: latest.id,
    schedule: latest.schedule,
    title: latest.title,
  });
};

/** Runs the Ritual now, showing the reason when it is refused. */
export function RunNowButton({
  client,
  isBlocked = false,
  isInHeader = false,
  isUnderway,
  label = "Run now",
  onError,
  ritualId,
}: {
  client: ServiceClient;
  /** What a screen reader hears, naming the Ritual where several rows each have this button. */
  label?: string;
  /** Whether the Ritual's outpost is archived, which keeps it from running. */
  isBlocked?: boolean;
  isInHeader?: boolean;
  isUnderway: boolean;
  onError?: (message: string | null) => void;
  ritualId: RitualId;
}) {
  const styles = useStyles();
  const { colors } = useTheme();
  const ritualStyles = useRitualStyles();
  const [error, setError] = useState<string | null>(null);
  const [isStarting, setStarting] = useState(false);
  const reportError = onError ?? setError;
  const isDisabled = isUnderway || isBlocked || isStarting;
  return (
    <View style={ritualStyles.runNow}>
      <Pressable
        accessibilityLabel={label}
        accessibilityRole="button"
        accessibilityState={{ busy: isStarting, disabled: isDisabled }}
        aria-busy={isStarting}
        disabled={isDisabled}
        onPress={async () => {
          setStarting(true);
          reportError(null);
          try {
            await client.request({ _tag: "RunRitual", ritualId });
          } catch (reason) {
            reportError(messageOf(reason));
          } finally {
            setStarting(false);
          }
        }}
        /**
         * The switch and the schedule apply to the next run; Run now starts one at any moment, whatever the schedule
         * and the switch (rituals).
         */
        style={[
          ritualStyles.runButton,
          isInHeader && { alignItems: "center", flexDirection: "row", gap: 5, minHeight: 28 },
          isDisabled && styles.buttonDisabled,
        ]}
      >
        {isInHeader && (
          <Svg height={14} viewBox="0 0 16 16" width={14}>
            <Path d="M5 2.5l8 5.5-8 5.5z" fill={colors.accentText} />
          </Svg>
        )}
        <Text style={ritualStyles.runButtonText}>Run now</Text>
      </Pressable>
      {error !== null && <Text style={styles.error}>{error}</Text>}
    </View>
  );
}

/**
 * Deletes the Ritual after one confirmation naming what is lost — the Ritual, its runs' errands, and their history —
 * and that Cancel keeps it (rituals): the call removes the whole tree, permanently.
 */
export function DeleteRitualButton({
  client,
  onError,
  ritualId,
  title,
}: {
  client: ServiceClient;
  onError: (message: string | null) => void;
  ritualId: RitualId;
  title: string;
}) {
  const styles = useStyles();
  const ritualStyles = useRitualStyles();
  const [isConfirming, setIsConfirming] = useState(false);
  const deletion = useOwnerAction();
  // The list hears the answer from inside the work, as this button may be gone with its row by then.
  const remove = () =>
    void deletion.run(() =>
      client.request({ _tag: "DeleteRitual", ritualId }).then(
        () => {
          setIsConfirming(false);
          onError(null);
        },
        (reason) => {
          setIsConfirming(false);
          onError(messageOf(reason));
        },
      ),
    );
  if (!isConfirming) {
    return (
      <Pressable
        accessibilityLabel={`Delete ${title}`}
        accessibilityRole="button"
        onPress={() => setIsConfirming(true)}
      >
        <Text style={ritualStyles.remove}>Delete</Text>
      </Pressable>
    );
  }
  return (
    <View style={ritualStyles.confirmation}>
      <Text style={styles.body}>{deleteRitualQuestion(title)}</Text>
      <Text style={styles.muted}>{deleteRitualLoss}</Text>
      <View style={ritualStyles.sentence}>
        <Pressable accessibilityLabel={deleteRitualConfirm} accessibilityRole="button" onPress={remove}>
          <Text style={ritualStyles.remove}>{deleteRitualConfirm}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={() => setIsConfirming(false)}>
          <Text style={styles.link}>Cancel</Text>
        </Pressable>
      </View>
    </View>
  );
}

/** A Ritual's Companion and its fallbacks in a line, such as "Sonnet 5.5 · Claude Code · 1 fallback". */
export const companionLineOf = (ritual: Pick<Ritual, "fallbacks" | "primary">) =>
  [
    modelLabelOf(ritual.primary.model),
    harnessLabels[ritual.primary.harness],
    ...(ritual.fallbacks.length === 0
      ? []
      : [`${ritual.fallbacks.length} fallback${ritual.fallbacks.length === 1 ? "" : "s"}`]),
  ].join(" · ");

/** The label of a Ritual's last run, or null when none has run. */
export const lastRunLabelOf = (lastRunState: RitualRunState | null, colors: Palette, ritualStyles: RitualStyles) =>
  lastRunState === null ? null : (
    <Text style={ritualStyles.fact}>
      Last run: <Text style={{ color: runStateColorsOf(colors)[lastRunState] }}>{runStateLabels[lastRunState]}</Text>
    </Text>
  );

/** How a Ritual's schedule, next run and last run read together as a line. */
export const scheduleLineOf = (
  ritual: Pick<Ritual, "isOn" | "lastRunState" | "nextRunAt" | "schedule">,
  ritualStyles: RitualStyles,
) => (
  <>
    <Text style={ritualStyles.cardSchedule}>Ritual · {scheduleLabelOf(ritual.schedule)}</Text>
    <Text style={ritualStyles.fact}>
      {nextRunLabelOf(ritual.isOn ? ritual.nextRunAt : null, Date.now())}
      {ritual.lastRunState === null ? "" : ` · Last run: ${runStateLabels[ritual.lastRunState]}`}
    </Text>
  </>
);

/** A Ritual's on or off switch, with the word it reads in beside it unless a label names it. */
export function RitualSwitch({
  client,
  isDisabled,
  label,
  onError,
  ritual,
}: {
  client: ServiceClient;
  /** Whether the Ritual's outpost is archived, which keeps it off. */
  isDisabled: boolean;
  /** Names the switch where no word stands beside it; then the On or Off word is left out. */
  label?: string;
  onError: (message: string | null) => void;
  ritual: Ritual;
}) {
  const styles = useStyles();
  const ritualStyles = useRitualStyles();
  return (
    <View style={ritualStyles.switch}>
      <Toggle
        isDisabled={isDisabled}
        onValueChange={(isOn) =>
          setRitualOn(client, ritual, isOn).then(
            () => onError(null),
            (reason) => onError(messageOf(reason)),
          )
        }
        value={ritual.isOn}
        {...(label === undefined ? {} : { label })}
      />
      {label === undefined && <Text style={styles.body}>{ritual.isOn ? "On" : "Off"}</Text>}
    </View>
  );
}
