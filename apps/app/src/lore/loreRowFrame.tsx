import type { ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import { isHovered } from "../ui/pointer";
import { useLoreStyles } from "./loreStyles";

/**
 * One row of the lore list: its text clamped to two lines with one meta line under it, and a press that opens it to show
 * the whole text and what `children` add (details and actions); a press on the text again closes it.
 */
export function LoreRowFrame({
  children,
  isOpen,
  meta,
  onToggle,
  text,
}: {
  /** What the opened row adds under its text. */
  children: ReactNode;
  isOpen: boolean;
  meta: string;
  onToggle: () => void;
  text: string;
}) {
  const styles = useLoreStyles();
  return (
    <View>
      <Pressable
        accessibilityLabel={`${text}. ${meta}`}
        accessibilityRole="button"
        aria-expanded={isOpen}
        onPress={onToggle}
        style={(state) => [styles.row, isHovered(state) && styles.hovered, isOpen && styles.open]}
      >
        <Text numberOfLines={isOpen ? undefined : 2} style={styles.text}>
          {text}
        </Text>
        <Text numberOfLines={1} style={styles.meta}>
          {meta}
        </Text>
      </Pressable>
      {isOpen && <View style={styles.expanded}>{children}</View>}
      <View style={styles.divider} />
    </View>
  );
}
