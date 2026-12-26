import type { MissionState, ThreadState } from "@outlore/contracts";
import { Switch, Text, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { useStyles } from "../foundation/styles";
import { stateLabels, useTheme } from "../foundation/theme";
import { stateMarkShapes } from "./stateMarkShapes";

/** An on and off switch in the accent color. */
export function Toggle({
  isDisabled = false,
  label,
  onValueChange,
  value,
}: {
  isDisabled?: boolean;
  label?: string;
  onValueChange: (value: boolean) => void;
  value: boolean;
}) {
  const { colors } = useTheme();
  // The web's switch takes the thumb's color when on from a prop the native types do not declare.
  const webSwitchColors = { activeThumbColor: colors.canvas };
  return (
    <Switch
      {...webSwitchColors}
      accessibilityLabel={label}
      disabled={isDisabled}
      onValueChange={onValueChange}
      thumbColor={colors.canvas}
      trackColor={{ false: colors.controlActive, true: colors.accent }}
      value={value}
    />
  );
}

/** A state's mark: its own shape in its own ink. */
export function StateMark({ size = 10, state }: { size?: number; state: ThreadState | MissionState }) {
  const { stateTones } = useTheme();
  const { path, strokeWidth } = stateMarkShapes[state];
  const { color } = stateTones[state];
  return (
    <Svg fill="none" height={size} viewBox="0 0 12 12" width={size}>
      <Path
        d={path}
        fill={strokeWidth === null ? color : "none"}
        stroke={strokeWidth === null ? "none" : color}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={strokeWidth ?? 0}
      />
    </Svg>
  );
}

/** A state named beside its mark; Attention alone is highlighted, so what waits for the owner stands out. */
export function StateBadge({ state }: { state: ThreadState | MissionState }) {
  const { stateTones } = useTheme();
  const styles = useStyles();
  const tone = stateTones[state];
  return (
    <View style={[styles.badge, state === "Attention" && { backgroundColor: tone.soft }]}>
      <StateMark state={state} />
      <Text style={[styles.badgeText, { color: tone.color }]}>{stateLabels[state]}</Text>
    </View>
  );
}

/** A conversation's state shown by its mark alone, with its meaning available to assistive technology. */
export function StateIndicator({ state }: { state: ThreadState | MissionState }) {
  const styles = useStyles();
  return (
    <View accessibilityLabel={stateLabels[state]} accessibilityRole="image" accessible style={styles.badge}>
      <StateMark state={state} />
    </View>
  );
}
