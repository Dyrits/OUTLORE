import type { RealmCrest } from "@outlore/contracts";
import { Platform, Pressable, ScrollView, Text, View } from "react-native";
import { fontSizes, fonts, makeThemedStyles, radii } from "../foundation/theme";
import { type CrestPillStyle, useCrestPillStyle } from "./crestPillPreference";
import { CrestView } from "./crestView";

// Floating pill switcher showing known Realms as Icons or Dots with horizontal overflow scrolling (CHG-0866).

const tooltipOf = (title: string): object => (Platform.OS === "web" ? { title } : {});

/** A Realm entry displayed inside the floating Crest pill. */
export type CrestPillRealm = {
  readonly crest: RealmCrest;
  readonly id: string;
  readonly isReachable?: boolean;
  /** Unique across hosts: two paired hosts each have a default Realm with the same id. */
  readonly key: string;
  readonly name: string;
};

/** Props for the floating Crest pill Realm switcher. */
export type CrestPillProps = {
  readonly activeKey: string | null;
  readonly onAddRealm?: () => void;
  readonly onSelectRealm: (key: string) => void;
  readonly realms: ReadonlyArray<CrestPillRealm>;
  readonly style?: CrestPillStyle;
};

const useStyles = makeThemedStyles((colors) => ({
  addButton: {
    alignItems: "center",
    backgroundColor: colors.control,
    borderColor: colors.edge,
    borderRadius: radii.pill,
    borderWidth: 1,
    height: 26,
    justifyContent: "center",
    width: 26,
  },
  addButtonPressed: {
    backgroundColor: colors.controlActive,
  },
  addLabel: {
    color: colors.textSecondary,
    fontFamily: fonts.sans,
    fontSize: fontSizes.md,
    fontWeight: "600",
    lineHeight: 16,
  },
  dot: {
    borderRadius: radii.pill,
    height: 8,
    width: 8,
  },
  dotActive: {
    backgroundColor: colors.text,
    borderColor: colors.text,
    borderWidth: 1.5,
  },
  dotButton: {
    alignItems: "center",
    borderRadius: radii.pill,
    height: 22,
    justifyContent: "center",
    width: 18,
  },
  dotDimmed: {
    opacity: 0.4,
  },
  dotInactive: {
    borderColor: colors.textSecondary,
    borderWidth: 1.5,
  },
  iconButton: {
    alignItems: "center",
    borderRadius: radii.pill,
    justifyContent: "center",
    padding: 1,
  },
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
  row: {
    alignItems: "center",
    flexDirection: "row",
    gap: 6,
  },
  scroller: {
    flexGrow: 0,
    flexShrink: 1,
  },
}));

/** Renders the floating Realm switcher pill in Icons or Dots style with an optional Add Realm action. */
export function CrestPill({ activeKey, onAddRealm, onSelectRealm, realms, style }: CrestPillProps) {
  const styles = useStyles();
  const preferredStyle = useCrestPillStyle();
  const displayStyle = style ?? preferredStyle;

  return (
    <View style={styles.pill}>
      <ScrollView
        contentContainerStyle={styles.row}
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.scroller}
      >
        {realms.map((realm) => {
          const isActive = realm.key === activeKey;
          const isDimmed = realm.isReachable === false;
          const label = isDimmed ? `${realm.name} (unreachable)` : realm.name;

          return (
            <Pressable
              accessibilityLabel={label}
              accessibilityRole="button"
              accessibilityState={{ selected: isActive }}
              key={realm.key}
              onPress={() => onSelectRealm(realm.key)}
              style={displayStyle === "Dots" ? styles.dotButton : styles.iconButton}
              {...tooltipOf(label)}
            >
              {displayStyle === "Dots" ? (
                <View
                  style={[
                    styles.dot,
                    isActive ? styles.dotActive : styles.dotInactive,
                    isDimmed ? styles.dotDimmed : null,
                  ]}
                />
              ) : (
                <CrestView crest={realm.crest} isActive={isActive} isDimmed={isDimmed} size={24} />
              )}
            </Pressable>
          );
        })}
      </ScrollView>
      {onAddRealm ? (
        <Pressable
          accessibilityLabel="Add Realm"
          accessibilityRole="button"
          onPress={onAddRealm}
          style={({ pressed }) => [styles.addButton, pressed ? styles.addButtonPressed : null]}
          {...tooltipOf("Add Realm")}
        >
          <Text style={styles.addLabel}>+</Text>
        </Pressable>
      ) : null}
    </View>
  );
}
