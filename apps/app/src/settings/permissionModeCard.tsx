import type { ThreadPermissionMode } from "@outlore/contracts";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { permissionModeDescriptions, permissionModeLabels, permissionModeOptions } from "../editors/permissionModes";
import { styles } from "../foundation/styles";
import { colors, fontSizes, fonts } from "../foundation/theme";
import { Choice } from "../ui/pickers";
import { SettingsCard } from "./settingsParts";

/**
 * The permission mode of the Companions section: the one default every thread without a mode of its own runs with,
 * whichever companion runs it, and a row that opens the standing permissions and the history of answers. The scope
 * line under the title is where a mode of a companion's own would be named once there is one (action-approval,
 * Permission modes); today the mode is global.
 */
export function PermissionModeCard({
  mode,
  onChange,
  onOpenStanding,
  sandboxProblem = null,
}: {
  mode: ThreadPermissionMode;
  onChange: (mode: ThreadPermissionMode) => void;
  onOpenStanding: () => void;
  /** What the sandbox lacks on this computer, shown only at the modes that lean on it. */
  sandboxProblem?: string | null;
}) {
  const leansOnSandbox = mode === "Auto" || mode === "FullAccess";
  return (
    <SettingsCard icon="shield" summary={permissionModeLabels[mode]} title="Permissions">
      <Text style={styles.muted}>
        Every thread without a mode of its own runs with this mode, whichever companion runs it, and the composer names
        it under Default permissions. Only you can change this; a thread cannot.
      </Text>
      <Choice
        label={(option) => permissionModeLabels[option]}
        onChange={onChange}
        options={permissionModeOptions}
        value={mode}
      />
      <Text style={styles.muted}>{permissionModeDescriptions[mode]}</Text>
      {sandboxProblem !== null && leansOnSandbox && (
        <Text style={styles.muted}>
          {sandboxProblem}{" "}
          {mode === "Auto"
            ? "Commands run without it; only sensitive actions ask."
            : "Commands run without it and without asking."}
        </Text>
      )}
      <Pressable
        accessibilityLabel="Standing permissions and history"
        accessibilityRole="button"
        onPress={onOpenStanding}
        style={local.row}
      >
        <View style={styles.flex}>
          <Text style={local.rowTitle}>Standing permissions and history</Text>
          <Text style={styles.muted}>What you allowed to go on without asking, and every answer you gave.</Text>
        </View>
        <Text style={local.chevron}>›</Text>
      </Pressable>
    </SettingsCard>
  );
}

const local = StyleSheet.create({
  chevron: { color: colors.textMuted, fontFamily: fonts.sans, fontSize: 22 },
  row: { alignItems: "center", flexDirection: "row", gap: 12 },
  rowTitle: { color: colors.text, fontFamily: fonts.sans, fontSize: fontSizes.base, fontWeight: "600" },
});
