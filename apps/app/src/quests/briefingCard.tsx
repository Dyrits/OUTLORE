import type { JournalView } from "@outlore/contracts";
import { Pressable, Text } from "react-native";
import { fontSizes, makeThemedStyles } from "../foundation/theme";
import { Group } from "./panelRows";
import { briefingTextOf } from "./questPanelRules";

/** Where the quest stands, in its journal's briefing; pressing it opens the journal, where the briefing is rewritten. */
export function BriefingCard({
  error,
  journal,
  onOpen,
}: {
  error: string | null;
  journal: JournalView | null;
  onOpen: () => void;
}) {
  const local = useLocalStyles();
  const { isError, isQuiet, text } = briefingTextOf(journal, error);
  return (
    <Group label="Briefing">
      <Pressable
        accessibilityLabel={`Open the journal. Briefing: ${text}`}
        accessibilityRole="button"
        onPress={onOpen}
        style={({ pressed }) => [local.body, pressed && local.pressed]}
      >
        <Text
          numberOfLines={8}
          style={[local.text, isQuiet && local.quiet, isError && local.error]}
          {...(isError ? { accessibilityRole: "alert" as const } : {})}
        >
          {text}
        </Text>
      </Pressable>
    </Group>
  );
}

const useLocalStyles = makeThemedStyles((colors, { fonts }) => ({
  body: { paddingHorizontal: 14, paddingVertical: 13 },
  error: { color: colors.dangerText },
  pressed: { backgroundColor: colors.controlActive },
  quiet: { color: colors.textMuted },
  text: { color: colors.text, fontFamily: fonts.sans, fontSize: fontSizes.base, lineHeight: 21 },
}));
