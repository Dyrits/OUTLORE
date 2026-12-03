import { useCallback, useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { fontSizes, makeThemedStyles, radii } from "../foundation/theme";

/** How long a notice stays before it leaves on its own. */
const noticeDurationMs = 8000;

/** A short word to the owner about their panes, and how to raise one; each new one replaces the last. */
export function usePaneNotice() {
  const [notice, setNotice] = useState<{ readonly text: string } | null>(null);
  useEffect(() => {
    if (notice === null) return;
    const timer = setTimeout(() => setNotice(null), noticeDurationMs);
    return () => clearTimeout(timer);
  }, [notice]);
  const notify = useCallback((text: string) => setNotice({ text }), []);
  const dismiss = useCallback(() => setNotice(null), []);
  return { dismiss, notify, text: notice?.text ?? null };
}

/** The notice drawn over the foot of the panes, read out as it appears. */
export function PaneNotice({ onDismiss, text }: { onDismiss: () => void; text: string | null }) {
  const local = useLocalStyles();
  if (text === null) return null;
  return (
    <View pointerEvents="box-none" style={local.layer}>
      <View style={local.card}>
        <Text accessibilityLiveRegion="polite" accessibilityRole="alert" style={local.text}>
          {text}
        </Text>
        <Pressable accessibilityLabel="Dismiss the notice" accessibilityRole="button" hitSlop={6} onPress={onDismiss}>
          <Text style={local.dismiss}>Dismiss</Text>
        </Pressable>
      </View>
    </View>
  );
}

const useLocalStyles = makeThemedStyles((colors) => ({
  card: {
    alignItems: "center",
    backgroundColor: colors.surface,
    borderColor: colors.edge,
    borderRadius: radii.md,
    borderWidth: 1,
    flexDirection: "row",
    gap: 12,
    maxWidth: 520,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  dismiss: { color: colors.accentText, fontSize: fontSizes.sm },
  layer: { alignItems: "center", bottom: 12, left: 12, position: "absolute", right: 12, zIndex: 10 },
  text: { color: colors.text, flexShrink: 1, fontSize: fontSizes.sm },
}));
