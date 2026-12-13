import type { Folder } from "@outlore/contracts";
import { Pressable, Text, View } from "react-native";
import { fontSizes, makeThemedStyles } from "../foundation/theme";
import { parentLabelOf } from "./folderPickerLabels";

/** One folder row in the folder picker: pressing the row steps into it, Use chooses it. */
export function FolderPickerRow({
  folder,
  onOpen,
  onUse,
}: {
  folder: Folder;
  onOpen: (path: string) => void;
  onUse: (path: string) => void;
}) {
  const local = useLocalStyles();
  return (
    <View style={local.row}>
      <Pressable accessibilityRole="button" onPress={() => onOpen(folder.path)} style={local.flex}>
        <Text numberOfLines={1} style={local.rowName}>
          📁 {folder.name}
        </Text>
        <Text numberOfLines={1} style={local.rowPath}>
          {parentLabelOf(folder.path)}
        </Text>
      </Pressable>
      <Pressable
        accessibilityLabel={`Use ${folder.name}`}
        accessibilityRole="button"
        onPress={() => onUse(folder.path)}
      >
        <Text style={local.link}>Use</Text>
      </Pressable>
    </View>
  );
}

const useLocalStyles = makeThemedStyles((colors, { fonts }) => ({
  flex: { flex: 1 },
  link: { color: colors.accentText, fontFamily: fonts.sans, fontSize: fontSizes.base, fontWeight: "600" },
  row: { alignItems: "center", flexDirection: "row", gap: 10, paddingVertical: 6 },
  rowName: { color: colors.text, fontFamily: fonts.sans, fontSize: fontSizes.base },
  rowPath: { color: colors.textMuted, fontFamily: fonts.mono, fontSize: fontSizes.sm },
}));
