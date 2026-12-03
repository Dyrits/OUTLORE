import { type ComponentRef, useRef, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { useTheme } from "../../foundation/theme";
import { handCursor, isHovered, noFocusRing } from "../../ui/pointer";
import { type FlyoutTarget, isSameFlyoutTarget } from "./flyoutRules";
import { filterOutposts, type OutpostLineItem, orderOutpostLine } from "./outpostLineRules";
import { useOutpostLineStyles } from "./outpostLineStyles";

/** A chip of the line that does something at once, such as opening a page. */
export type LineShortcut = { readonly label: string; readonly onPress: () => void };

/** Props for the Outposts line: its chips, its overflow search list, and the flyout it asks for. */
export type OutpostLineProps = {
  /** The flyout on show, which its chip marks. */
  readonly flyout: FlyoutTarget | null;
  readonly onChooseFlyout: (target: FlyoutTarget) => void;
  /** Starts a new Outpost; the chip is left out when it is not given. */
  readonly onNewOutpost?: (() => void) | undefined;
  readonly outposts: ReadonlyArray<OutpostLineItem>;
  /** The Outpost whose channel is open. */
  readonly selectedOutpostId?: string | null;
  /** Further pages that sit on the line after the flyouts' chips. */
  readonly shortcuts?: ReadonlyArray<LineShortcut>;
};

const borderlands: FlyoutTarget = { kind: "borderlands" };
const rituals: FlyoutTarget = { kind: "rituals" };

/** The Outposts line: up to four Outposts, "+N" for the rest, the Borderlands and Rituals chips, a new-Outpost chip, and the shortcuts given. */
export function OutpostLine({
  flyout,
  onChooseFlyout,
  onNewOutpost,
  outposts,
  selectedOutpostId = null,
  shortcuts = [],
}: OutpostLineProps) {
  const { colors } = useTheme();
  const styles = useOutpostLineStyles();
  const [isOverflowOpen, setIsOverflowOpen] = useState(false);
  const [query, setQuery] = useState("");
  const overflowChip = useRef<ComponentRef<typeof View>>(null);
  const { all, overflowCount, visible } = orderOutpostLine(outposts);
  const filteredOutposts = filterOutposts(all, query);
  const choose = (target: FlyoutTarget) => {
    setIsOverflowOpen(false);
    onChooseFlyout(target);
  };
  const chipOf = (key: string, label: string, isActive: boolean, onPress: () => void, isPinned = false) => (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      accessibilityState={{ selected: isActive }}
      key={key}
      onPress={onPress}
      style={(state) => [
        styles.control,
        styles.chip,
        styles.outpostChip,
        handCursor,
        isHovered(state) && styles.hovered,
        isActive && styles.chipActive,
      ]}
    >
      {isPinned ? <View style={styles.pinDot} /> : null}
      <Text numberOfLines={1} style={[styles.chipText, isActive && styles.chipTextActive]}>
        {label}
      </Text>
    </Pressable>
  );
  const isOutpostActive = (outpost: OutpostLineItem) =>
    isSameFlyoutTarget({ id: outpost.id, kind: "outpost" }, flyout) || selectedOutpostId === outpost.id;
  return (
    <View style={styles.container}>
      <Text style={styles.heading}>Outposts</Text>
      <View style={styles.row}>
        {visible.map((outpost) =>
          chipOf(
            outpost.id,
            outpost.name,
            isOutpostActive(outpost),
            () => choose({ id: outpost.id, kind: "outpost" }),
            outpost.pinnedAt !== null,
          ),
        )}
        {overflowCount > 0 ? (
          <Pressable
            accessibilityLabel={`Show ${overflowCount} more outposts`}
            accessibilityRole="button"
            onPress={() => setIsOverflowOpen((open) => !open)}
            ref={overflowChip}
            style={(state) => [
              styles.control,
              styles.chip,
              styles.overflowChip,
              handCursor,
              isHovered(state) && styles.hovered,
              isOverflowOpen && styles.chipActive,
            ]}
          >
            <Text style={[styles.chipText, isOverflowOpen && styles.chipTextActive]}>{`+${overflowCount}`}</Text>
          </Pressable>
        ) : null}
        {chipOf("borderlands", "Borderlands", isSameFlyoutTarget(borderlands, flyout), () => choose(borderlands))}
        {chipOf("rituals", "Rituals", isSameFlyoutTarget(rituals, flyout), () => choose(rituals))}
        {shortcuts.map((shortcut) => chipOf(`shortcut:${shortcut.label}`, shortcut.label, false, shortcut.onPress))}
        {onNewOutpost === undefined ? null : (
          <Pressable
            accessibilityLabel="Visit a new outpost"
            accessibilityRole="button"
            onPress={onNewOutpost}
            style={(state) => [
              styles.control,
              styles.chip,
              styles.overflowChip,
              handCursor,
              isHovered(state) && styles.hovered,
            ]}
          >
            <Text style={styles.chipText}>＋</Text>
          </Pressable>
        )}
      </View>
      {isOverflowOpen ? (
        <View style={styles.panel}>
          <TextInput
            accessibilityLabel="Filter outposts"
            onChangeText={setQuery}
            placeholder="Filter outposts…"
            placeholderTextColor={colors.placeholder}
            style={[styles.control, styles.input, noFocusRing]}
            value={query}
          />
          {filteredOutposts.length === 0 ? (
            <Text style={styles.muted}>No matching outposts.</Text>
          ) : (
            filteredOutposts.map((outpost) => (
              <Pressable
                accessibilityLabel={outpost.name}
                accessibilityRole="button"
                key={outpost.id}
                onPress={() => {
                  // This row leaves with the list, so the chip that opened the list is where the flyout hands focus back.
                  overflowChip.current?.focus();
                  choose({ id: outpost.id, kind: "outpost" });
                }}
                style={(state) => [styles.item, handCursor, isHovered(state) && styles.hovered]}
              >
                {outpost.pinnedAt !== null ? <View style={styles.pinDot} /> : null}
                <Text numberOfLines={1} style={styles.itemText}>
                  {outpost.name}
                </Text>
              </Pressable>
            ))
          )}
        </View>
      ) : null}
    </View>
  );
}
