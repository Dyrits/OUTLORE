import { Pressable, Text, View } from "react-native";
import { fontSizes, makeThemedStyles, useTheme } from "../foundation/theme";
import { handCursor } from "../ui/pointer";
import { radioGroupKeysOf, radioTabStopOf } from "../ui/radioKeys";
import { RowIcon, type RowIconName } from "../ui/rowIcons";

/** Where a new outpost gets its workspace, if it has one. */
export type OutpostSource = "Empty" | "Folder" | "Git" | "Project";

const sources: ReadonlyArray<{ readonly icon: RowIconName; readonly id: OutpostSource; readonly title: string }> = [
  { icon: "folder", id: "Folder", title: "Local folder" },
  { icon: "branch", id: "Git", title: "Git repository" },
  { icon: "plus", id: "Project", title: "New project" },
  { icon: "map", id: "Empty", title: "No folder" },
];

/** The ways to make an outpost, one of them chosen. */
export function OutpostSourceChoices({
  chosen,
  computer,
  isDisabled = false,
  onChoose,
}: {
  chosen: OutpostSource;
  /** How the computer whose folders are used is named in a sentence. */
  computer: string;
  isDisabled?: boolean;
  onChoose: (source: OutpostSource) => void;
}) {
  const { colors } = useTheme();
  const local = useLocalStyles();
  const ids = sources.map(({ id }) => id);
  const details: Record<OutpostSource, string> = {
    Empty: "A place for quests that need no files",
    Folder: `Use a folder that is already on ${computer}`,
    Git: "Clone from a URL or from GitHub",
    Project: "Start an empty Git repository",
  };
  return (
    <View
      accessibilityLabel="Where the outpost's files come from"
      accessibilityRole="radiogroup"
      style={local.choices}
      {...radioGroupKeysOf(ids, onChoose, isDisabled)}
    >
      {sources.map(({ icon, id, title }, index) => {
        const isChosen = id === chosen;
        return (
          <Pressable
            accessibilityRole="radio"
            accessibilityState={{ checked: isChosen, disabled: isDisabled }}
            aria-checked={isChosen}
            disabled={isDisabled}
            key={id}
            onPress={() => onChoose(id)}
            style={({ pressed }) => [local.choice, isChosen && local.chosen, pressed && local.pressed]}
            // A disabled radio keeps its own place outside the tab order.
            {...(isDisabled ? {} : radioTabStopOf(index, ids.indexOf(chosen)))}
          >
            <RowIcon name={icon} tint={colors.text} />
            <View style={local.words}>
              <Text style={local.title}>{title}</Text>
              <Text style={local.detail}>{details[id]}</Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const useLocalStyles = makeThemedStyles((colors, { fonts, radii }) => ({
  choice: {
    alignItems: "center",
    borderColor: colors.border,
    borderRadius: radii.md,
    borderWidth: 1,
    flexDirection: "row",
    gap: 12,
    minHeight: 54,
    paddingHorizontal: 13,
    paddingVertical: 8,
    ...handCursor,
  },
  choices: { gap: 8 },
  chosen: { backgroundColor: colors.accentSoft, borderColor: colors.accent },
  detail: { color: colors.textMuted, fontFamily: fonts.sans, fontSize: fontSizes.sm },
  pressed: { opacity: 0.8 },
  title: { color: colors.text, fontFamily: fonts.sans, fontSize: fontSizes.md, fontWeight: "600" },
  words: { flex: 1, gap: 2 },
}));
