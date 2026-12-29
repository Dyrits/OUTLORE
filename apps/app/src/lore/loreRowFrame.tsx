import type { ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import { ActionMenu } from "../ui/actionMenu";
import { isHovered } from "../ui/pointer";
import { useLoreStyles } from "./loreStyles";

/**
 * One row of the lore list: its text clamped to two lines with a line under it, its kind and age beside them where there
 * is room, and its actions in a menu. A press opens it to show the whole text and what `children` add.
 */
export function LoreRowFrame({
  actions,
  age = null,
  isAlwaysShort = false,
  badge = null,
  children,
  footer,
  isOpen,
  label,
  meta,
  onToggle,
  text,
}: {
  actions: Parameters<typeof ActionMenu>[0]["actions"];
  /** How long ago it was saved, at the row's end; null where the line under the text says it. */
  age?: string | null;
  /** Whether an opened row keeps its two lines, its whole text being beside the list. */
  isAlwaysShort?: boolean;
  /** Its kind, at the row's start; null where the line under the text says it. */
  badge?: string | null;
  /** What the opened row adds under its text. */
  children?: ReactNode;
  /** What is said under the row whether it is open or not, such as a refused action. */
  footer?: ReactNode;
  isOpen: boolean;
  /** All the row says of its entry, for a reader of the screen. */
  label: string;
  meta: string;
  onToggle: () => void;
  text: string;
}) {
  const styles = useLoreStyles();
  return (
    <View style={styles.entry}>
      <View style={[styles.line, isOpen && styles.open]}>
        <Pressable
          accessibilityLabel={`${text}. ${label}`}
          accessibilityRole="button"
          aria-expanded={isOpen}
          onPress={onToggle}
          style={(state) => [styles.row, isHovered(state) && styles.hovered]}
        >
          {badge !== null && (
            <View style={styles.badge}>
              <Text numberOfLines={1} style={styles.badgeText}>
                {badge}
              </Text>
            </View>
          )}
          <View style={styles.words}>
            <Text numberOfLines={isOpen && !isAlwaysShort ? undefined : 2} style={styles.text}>
              {text}
            </Text>
            <Text numberOfLines={1} style={styles.meta}>
              {meta}
            </Text>
          </View>
          {age !== null && <Text style={styles.meta}>{age}</Text>}
        </Pressable>
        <ActionMenu accessibilityLabel={`Actions for ${text.slice(0, 60)}`} actions={actions} />
      </View>
      {isOpen && children !== undefined && children !== false && <View style={styles.expanded}>{children}</View>}
      {footer}
    </View>
  );
}
