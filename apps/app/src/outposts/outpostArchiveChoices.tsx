import type { MissionId, OutpostArchivePreview } from "@outlore/contracts";
import { Pressable, Text, View } from "react-native";
import { useStyles } from "../foundation/styles";
import { makeThemedStyles, outlineOf } from "../foundation/theme";

/** The quests the owner may carry out of the outpost, each with a checkbox; one at work cannot be chosen. */
export function QuestChecklist({
  isBusy,
  moved,
  onToggle,
  quests,
}: {
  isBusy: boolean;
  moved: ReadonlySet<MissionId>;
  onToggle: (id: MissionId) => void;
  quests: OutpostArchivePreview["quests"];
}) {
  const styles = useStyles();
  const local = useLocalStyles();
  return (
    <View style={local.list}>
      {quests.map((quest) => {
        const isChecked = moved.has(quest.id);
        return (
          <Pressable
            accessibilityLabel={`Take ${quest.title} out of the outpost instead of archiving it`}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: isChecked, disabled: isBusy || quest.isWorking }}
            aria-checked={isChecked}
            disabled={isBusy || quest.isWorking}
            key={quest.id}
            onPress={() => onToggle(quest.id)}
            style={[local.row, isChecked && local.checked, quest.isWorking && local.dim]}
          >
            <View style={[local.box, isChecked && local.boxChecked]}>
              {isChecked && <Text style={local.tick}>✓</Text>}
            </View>
            <View style={local.text}>
              <Text numberOfLines={2} style={styles.body}>
                {quest.title}
              </Text>
              <Text style={styles.muted}>
                {quest.isWorking
                  ? "At work: stop it first to move it. It will be stopped and archived."
                  : isChecked
                    ? "Leaves the outpost, in no outpost"
                    : "Archived with the outpost"}
              </Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const useLocalStyles = makeThemedStyles((colors, { outlineWidth, radii }) => {
  const outline = outlineOf(colors, outlineWidth);
  return {
    box: {
      ...outline,
      alignItems: "center",
      // The box is the only sign of an unchecked choice, so its edge is the strong one.
      borderColor: colors.borderStrong,
      borderRadius: radii.sm,
      height: 20,
      justifyContent: "center",
      width: 20,
    },
    boxChecked: { backgroundColor: colors.accent },
    checked: { backgroundColor: colors.controlActive, borderColor: colors.accentText },
    dim: { opacity: 0.6 },
    list: { gap: 8 },
    row: { ...outline, alignItems: "center", borderRadius: radii.md, flexDirection: "row", gap: 12, padding: 10 },
    text: { flex: 1, gap: 2, minWidth: 0 },
    tick: { color: colors.onAccent, fontSize: 14, fontWeight: "700", lineHeight: 16 },
  };
});
