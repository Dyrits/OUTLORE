import type { ReactNode } from "react";
import { Modal, Pressable, ScrollView, Text, View } from "react-native";
import { fontSizes, makeThemedStyles, outlineOf, useTheme } from "../foundation/theme";
import { Backdrop } from "./backdrop";
import { handCursor } from "./pointer";
import { RowIcon } from "./rowIcons";
import { useOpenerFocus } from "./useOpenerFocus";

/** An outpost decision above the page, with bounded scrolling and no dismiss while a save is pending. */
export function OutpostDialog({
  children,
  isBusy = false,
  onCancel,
  title,
}: {
  children: ReactNode;
  isBusy?: boolean;
  onCancel: () => void;
  title: string;
}) {
  const local = useLocalStyles();
  const { colors } = useTheme();
  useOpenerFocus();
  const cancel = () => {
    if (!isBusy) onCancel();
  };
  return (
    <Modal accessibilityLabel={title} animationType="fade" onRequestClose={cancel} transparent visible>
      <View style={local.backdrop}>
        <Backdrop label="Cancel" onPress={cancel} />
        <View accessibilityViewIsModal style={local.dialog}>
          <ScrollView contentContainerStyle={local.content} keyboardShouldPersistTaps="handled">
            <View style={local.heading}>
              <Text accessibilityRole="header" style={local.title}>
                {title}
              </Text>
              <Pressable
                accessibilityLabel="Close"
                accessibilityRole="button"
                disabled={isBusy}
                onPress={cancel}
                style={local.close}
              >
                <RowIcon name="close" tint={colors.textMuted} />
              </Pressable>
            </View>
            {children}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

/** The actions that end a dialog, at its right edge, the main one last. */
export function DialogFooter({ children }: { children: ReactNode }) {
  const local = useLocalStyles();
  return <View style={local.footer}>{children}</View>;
}

const useLocalStyles = makeThemedStyles((colors, { fonts, outlineWidth, radii }) => {
  const outline = outlineOf(colors, outlineWidth);
  return {
    backdrop: {
      alignItems: "center",
      backgroundColor: "rgba(5,10,18,0.5)",
      flex: 1,
      justifyContent: "center",
      padding: 16,
    },
    close: { alignItems: "center", height: 28, justifyContent: "center", width: 28, ...handCursor },
    content: { gap: 16, padding: 20 },
    dialog: {
      ...outline,
      backgroundColor: colors.page,
      borderRadius: radii.xl,
      maxHeight: "90%",
      maxWidth: 520,
      width: "100%",
    },
    footer: { flexDirection: "row", flexWrap: "wrap", gap: 8, justifyContent: "flex-end" },
    heading: { alignItems: "center", flexDirection: "row", gap: 12, justifyContent: "space-between" },
    title: { color: colors.text, flex: 1, fontFamily: fonts.sans, fontSize: fontSizes.lg, fontWeight: "700" },
  };
});
