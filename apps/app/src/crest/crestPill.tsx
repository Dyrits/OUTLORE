import type { RealmCrest } from "@outlore/contracts";
import { useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { isMobileApp } from "../foundation/browser/page";
import { fontSizes, makeThemedStyles } from "../foundation/theme";
import { handCursor, isHovered } from "../ui/pointer";
import { CrestArtView } from "./crestArtView";
import { type CrestPillStyle, useCrestPillStyle } from "./crestPillPreference";
import { crestLabelOf, crestTargetSize, phoneHitSlopOf } from "./crestPillRealms";

// Floating pill switcher showing known Realms as Icons or Dots with horizontal overflow scrolling (CHG-0866).
// react-native-web drops `title` on a Pressable, so the pill draws its own hover label above itself (CHG-0881).

/** A Realm entry displayed inside the floating Crest pill. */
export type CrestPillRealm = {
  readonly crest: RealmCrest;
  /** Why the Realm's host is not reached, where a watch link told it. */
  readonly failure?: string;
  /** Whether something in the Realm needs the owner, which its Crest marks with a dot. */
  readonly hasAttention?: boolean;
  /** Shown beside the Realm name when the pill holds Realms from more than one host. */
  readonly hostName?: string;
  readonly id: string;
  readonly isReachable: boolean;
  /** Unique across hosts: two paired hosts each have a default Realm with the same id. */
  readonly key: string;
  readonly name: string;
};

/** Props for the floating Crest pill Realm switcher. */
export type CrestPillProps = {
  readonly activeKey: string | null;
  /** When true, draws Crests directly on the bar with no nested rounded pill frame. */
  readonly isFlat?: boolean | undefined;
  readonly onAddRealm?: () => void;
  readonly onSelectRealm: (key: string) => void;
  readonly realms: ReadonlyArray<CrestPillRealm>;
  readonly style?: CrestPillStyle;
};

const hitSlop = phoneHitSlopOf(isMobileApp);

const useStyles = makeThemedStyles((colors, { fonts, radii }) => ({
  addButton: {
    alignItems: "center",
    backgroundColor: colors.control,
    borderColor: colors.edge,
    borderRadius: radii.pill,
    borderWidth: 1,
    height: crestTargetSize,
    justifyContent: "center",
    width: crestTargetSize,
  },
  addButtonPressed: { backgroundColor: colors.controlActive },
  addLabel: {
    color: colors.textSecondary,
    fontFamily: fonts.sans,
    fontSize: fontSizes.md,
    fontWeight: "600",
    lineHeight: 16,
  },
  // At the top corner, apart from the unreachable mark at the bottom one.
  attentionMark: {
    backgroundColor: colors.warning,
    borderColor: colors.surface,
    borderRadius: radii.pill,
    borderWidth: 1.5,
    height: 9,
    position: "absolute",
    right: 0,
    top: 0,
    width: 9,
  },
  dot: { borderRadius: radii.pill, height: 8, width: 8 },
  dotActive: { backgroundColor: colors.text, borderColor: colors.text, borderWidth: 1.5 },
  dotButton: {
    alignItems: "center",
    borderRadius: radii.pill,
    height: crestTargetSize,
    justifyContent: "center",
    width: crestTargetSize,
  },
  dotDimmed: { opacity: 0.4 },
  dotInactive: { borderColor: colors.textSecondary, borderWidth: 1.5 },
  flat: { alignItems: "center", flexDirection: "row", gap: 6, maxWidth: "100%" },
  hoverLabel: {
    backgroundColor: colors.bubble,
    borderColor: colors.edge,
    borderRadius: radii.sm,
    borderWidth: 1,
    bottom: "100%",
    marginBottom: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    position: "absolute",
  },
  hoverText: { color: colors.text, fontFamily: fonts.sans, fontSize: fontSizes.sm },
  iconButton: { alignItems: "center", borderRadius: radii.pill, justifyContent: "center", padding: 1 },
  pill: {
    alignItems: "center",
    backgroundColor: colors.surface,
    borderColor: colors.edge,
    borderRadius: radii.pill,
    borderWidth: 1,
    flexDirection: "row",
    gap: 6,
    maxWidth: "100%",
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  row: { alignItems: "center", flexDirection: "row", gap: 6 },
  scroller: { flexGrow: 0, flexShrink: 1 },
  target: handCursor,
  // An unreachable Realm carries a mark of its own, not only a fainter shape.
  unreachableMark: {
    backgroundColor: colors.danger,
    borderColor: colors.surface,
    borderRadius: radii.pill,
    borderWidth: 1.5,
    bottom: 0,
    height: 9,
    position: "absolute",
    right: 0,
    width: 9,
  },
}));

/** Renders the Realm switcher in Icons or Dots style, either in a floating pill or flat on the bottom bar. */
export function CrestPill({ activeKey, isFlat = false, onAddRealm, onSelectRealm, realms, style }: CrestPillProps) {
  const styles = useStyles();
  const preferredStyle = useCrestPillStyle();
  const displayStyle = style ?? preferredStyle;
  const [hoveredLabel, setHoveredLabel] = useState<string | null>(null);

  return (
    <View style={isFlat ? styles.flat : styles.pill}>
      {hoveredLabel !== null && (
        <View pointerEvents="none" style={styles.hoverLabel}>
          <Text numberOfLines={3} style={styles.hoverText}>
            {hoveredLabel}
          </Text>
        </View>
      )}
      <ScrollView
        contentContainerStyle={styles.row}
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.scroller}
      >
        {realms.map((realm) => {
          const isActive = realm.key === activeKey;
          const isDimmed = !realm.isReachable;
          const label = crestLabelOf(realm);
          return (
            <Pressable
              accessibilityLabel={label}
              accessibilityRole="button"
              accessibilityState={{ selected: isActive }}
              hitSlop={hitSlop}
              key={realm.key}
              onHoverIn={() => setHoveredLabel(label)}
              onHoverOut={() => setHoveredLabel((current) => (current === label ? null : current))}
              onPress={() => onSelectRealm(realm.key)}
              style={[displayStyle === "Dots" ? styles.dotButton : styles.iconButton, styles.target]}
            >
              {displayStyle === "Dots" ? (
                <View
                  style={[styles.dot, isActive ? styles.dotActive : styles.dotInactive, isDimmed && styles.dotDimmed]}
                />
              ) : (
                <CrestArtView
                  isActive={isActive}
                  isDimmed={isDimmed}
                  name={realm.name}
                  number={realm.crest.number}
                  size={24}
                />
              )}
              {isDimmed && <View style={styles.unreachableMark} testID="crest-unreachable" />}
              {realm.hasAttention === true && <View style={styles.attentionMark} testID="crest-needs-owner" />}
            </Pressable>
          );
        })}
      </ScrollView>
      {onAddRealm ? (
        <Pressable
          accessibilityLabel="Add Realm"
          accessibilityRole="button"
          hitSlop={hitSlop}
          onHoverIn={() => setHoveredLabel("Add Realm")}
          onHoverOut={() => setHoveredLabel((current) => (current === "Add Realm" ? null : current))}
          onPress={onAddRealm}
          style={(state) => [
            styles.addButton,
            styles.target,
            (state.pressed || isHovered(state)) && styles.addButtonPressed,
          ]}
        >
          <Text style={styles.addLabel}>+</Text>
        </Pressable>
      ) : null}
    </View>
  );
}
