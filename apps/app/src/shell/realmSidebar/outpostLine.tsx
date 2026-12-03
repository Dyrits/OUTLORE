import { type ComponentRef, useRef, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { useTheme } from "../../foundation/theme";
import { handCursor, isHovered, noFocusRing } from "../../ui/pointer";
import { type FlyoutTarget, isSameFlyoutTarget } from "./flyoutRules";
import { filterOutposts, type OutpostLineItem, orderOutpostLine } from "./outpostLineRules";
import { useOutpostLineStyles } from "./outpostLineStyles";

/** Props for the Outposts line: its chips, its overflow search list, and the flyout it asks for. */
export type OutpostLineProps = {
  /** The flyout on show, which its chip marks. */
  readonly flyout: FlyoutTarget | null;
  readonly onChooseFlyout: (target: FlyoutTarget) => void;
  /** Starts a new Outpost; the overflow list offers it, and the trailing chip stays when it is not given. */
  readonly onNewOutpost?: (() => void) | undefined;
  readonly outposts: ReadonlyArray<OutpostLineItem>;
  /** The Outpost whose channel is open. */
  readonly selectedOutpostId?: string | null;
};

const borderlands: FlyoutTarget = { kind: "borderlands" };
const rituals: FlyoutTarget = { kind: "rituals" };

/** The Outposts line: up to four Outposts, a trailing chip for the rest, and the Borderlands and Rituals chips. */
export function OutpostLine({
  flyout,
  onChooseFlyout,
  onNewOutpost,
  outposts,
  selectedOutpostId = null,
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
      style={(state) => [styles.chip, handCursor, isHovered(state) && styles.hovered, isActive && styles.chipActive]}
    >
      {isPinned ? <View style={styles.pinDot} /> : null}
      <Text numberOfLines={1} style={[styles.chipText, isActive && styles.chipTextActive]}>
        {label}
      </Text>
    </Pressable>
  );
  const isOutpostActive = (outpost: OutpostLineItem) =>
    isSameFlyoutTarget({ id: outpost.id, kind: "outpost" }, flyout) || selectedOutpostId === outpost.id;
  // The trailing chip opens the searchable list of the rest, and stays for it alone when every Outpost fits.
  const shouldShowOverflow = overflowCount > 0 || onNewOutpost !== undefined;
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
        {shouldShowOverflow ? (
          <Pressable
            accessibilityLabel={overflowCount > 0 ? `Show ${overflowCount} more outposts` : "More outposts"}
            accessibilityRole="button"
            accessibilityState={{ selected: isOverflowOpen }}
            onPress={() => setIsOverflowOpen((open) => !open)}
            ref={overflowChip}
            style={(state) => [
              styles.chip,
              styles.overflowChip,
              handCursor,
              isHovered(state) && styles.hovered,
              isOverflowOpen && styles.chipActive,
            ]}
          >
            <Text style={[styles.chipText, isOverflowOpen && styles.chipTextActive]}>
              {overflowCount > 0 ? `+${overflowCount}` : "＋"}
            </Text>
          </Pressable>
        ) : null}
        {chipOf("borderlands", "Borderlands", isSameFlyoutTarget(borderlands, flyout), () => choose(borderlands))}
        {chipOf("rituals", "Rituals", isSameFlyoutTarget(rituals, flyout), () => choose(rituals))}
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
          {filteredOutposts.length === 0 && onNewOutpost === undefined ? (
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
          {onNewOutpost === undefined ? null : (
            <Pressable
              accessibilityLabel="Visit a new outpost"
              accessibilityRole="button"
              onPress={() => {
                setIsOverflowOpen(false);
                onNewOutpost();
              }}
              style={(state) => [styles.item, handCursor, isHovered(state) && styles.hovered]}
            >
              <Text numberOfLines={1} style={styles.newOutpostText}>
                New Outpost…
              </Text>
            </Pressable>
          )}
        </View>
      ) : null}
    </View>
  );
}
