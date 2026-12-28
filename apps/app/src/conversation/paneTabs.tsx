import { useEffect, useRef, useState } from "react";
import { Animated, Easing, Pressable, ScrollView, type ScrollViewInstance, Text, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { crossedSwordsPaths } from "../foundation/emblems";
import { useStyles } from "../foundation/styles";
import { fontSizes, makeThemedStyles, useTheme } from "../foundation/theme";
import { chipIcons } from "../ui/chips";
import { errandsIconPath } from "../ui/composerIcons";

/** The side padding of a phone's pane, which its tab bar reaches past to the window's edges. */
export const paneGutter = 16;
const unfoldMilliseconds = 240;
// How much of the tab before the selected one stays in sight when the bar scrolls the selected tab into view.
const scrollLeadIn = 24;

type TabIcon = { readonly paths: ReadonlyArray<string>; readonly viewBox: string };

// The same drawings the chips and the bottom bar give these things.
const tabIcons = {
  Companions: chipIcons.companion,
  Details: { paths: ["M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16z", "M12 11v5", "M12 8h.01"], viewBox: "0 0 24 24" },
  Errand: chipIcons.errand,
  Errands: { paths: [errandsIconPath], viewBox: "0 0 20 20" },
  History: { paths: ["M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16z", "M12 8v4l3 2"], viewBox: "0 0 24 24" },
  Missives: { paths: ["M4 5h16v11H10l-4 4v-4H4z"], viewBox: "0 0 24 24" },
  Outpost: chipIcons.outpost,
  Quest: chipIcons.quest,
  Quests: { paths: crossedSwordsPaths, viewBox: "0 0 24 24" },
  Ritual: chipIcons.ritual,
  Rituals: chipIcons.ritual,
} satisfies Record<string, TabIcon>;

/** The names a pane's tab can carry, each drawn as an icon on a phone. */
export type TabName = keyof typeof tabIcons;

/** One tab of the phone's bar: its icon alone, or while selected the icon with its name unfolded beside it. */
function IconTab({
  icon,
  isSelected,
  name,
  onFocus,
  onPress,
}: {
  icon: TabIcon;
  isSelected: boolean;
  name: string;
  /** Told where the tab starts once it is selected, so the bar can scroll it into view. */
  onFocus: (x: number) => void;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  const local = useLocalStyles();
  // The name is measured once, and the width it unfolds to animates up to it, over an underline.
  const [labelWidth, setLabelWidth] = useState(0);
  const unfolded = useRef(new Animated.Value(isSelected ? 1 : 0)).current;
  useEffect(() => {
    Animated.timing(unfolded, {
      duration: unfoldMilliseconds,
      easing: Easing.out(Easing.cubic),
      toValue: isSelected ? 1 : 0,
      useNativeDriver: false,
    }).start();
  }, [isSelected, unfolded]);
  const ink = isSelected ? colors.accentText : colors.textMuted;
  return (
    <Pressable
      accessibilityLabel={name}
      accessibilityRole="tab"
      accessibilityState={{ selected: isSelected }}
      aria-selected={isSelected}
      onLayout={(event) => {
        if (isSelected) onFocus(event.nativeEvent.layout.x);
      }}
      onPress={onPress}
      style={[local.tab, isSelected && local.tabSelected]}
    >
      <Svg
        fill="none"
        height={22}
        stroke={ink}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1.7}
        viewBox={icon.viewBox}
        width={22}
      >
        {icon.paths.map((path) => (
          <Path d={path} key={path} />
        ))}
      </Svg>
      {/* The name, drawn off sight once to learn how wide it is: in a wide box the narrow tab does not squeeze, clipped
          to nothing so the box does not widen the bar's scroll. */}
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        pointerEvents="none"
        style={local.measureClip}
      >
        <View style={local.measureRoom}>
          <Text
            numberOfLines={1}
            // The web reports whole pixels, so a fraction of one could be lost and cut the last letter.
            onLayout={(event) => setLabelWidth(Math.ceil(event.nativeEvent.layout.width) + 1)}
            style={local.label}
          >
            {name}
          </Text>
        </View>
      </View>
      <Animated.View
        style={{
          opacity: unfolded,
          overflow: "hidden",
          width: unfolded.interpolate({ inputRange: [0, 1], outputRange: [0, labelWidth] }),
        }}
      >
        <Text numberOfLines={1} style={[local.label, { color: ink, width: labelWidth }]}>
          {name}
        </Text>
      </Animated.View>
    </Pressable>
  );
}

/** The tabs under a pane's header, which select the body shown within that pane. */
export function PaneTabs<Name extends TabName>({
  counts = {},
  isTouch = false,
  names,
  onSelect,
  selected,
}: {
  /** How many things a tab holds, shown after its name on the desktop; a tab with none shows its name alone. */
  counts?: Partial<Record<Name, number>>;
  isTouch?: boolean;
  names: ReadonlyArray<Name>;
  onSelect: (name: Name) => void;
  selected: Name;
}) {
  const styles = useStyles();
  const local = useLocalStyles();
  const { colors } = useTheme();
  const scroller = useRef<ScrollViewInstance>(null);
  // On a phone they are a bar of icons running edge to edge under the header: the selected tab unfolds its name beside
  // its icon, and the others stay icons.
  if (isTouch)
    return (
      <View style={local.bar}>
        <ScrollView
          accessibilityLabel="Pane views"
          accessibilityRole="tablist"
          contentContainerStyle={local.strip}
          horizontal
          ref={scroller}
          showsHorizontalScrollIndicator={false}
        >
          {names.map((name) => (
            <IconTab
              icon={tabIcons[name]}
              isSelected={selected === name}
              key={name}
              name={name}
              onFocus={(x) => scroller.current?.scrollTo({ animated: true, x: Math.max(0, x - scrollLeadIn) })}
              onPress={() => onSelect(name)}
            />
          ))}
        </ScrollView>
      </View>
    );
  return (
    <View accessibilityLabel="Pane views" accessibilityRole="tablist" style={local.track}>
      {names.map((name) => {
        const count = counts[name] ?? 0;
        const icon = tabIcons[name];
        const ink = selected === name ? colors.text : colors.textMuted;
        return (
          <Pressable
            accessibilityLabel={count > 0 ? `${name}, ${count}` : name}
            accessibilityRole="tab"
            accessibilityState={{ selected: selected === name }}
            aria-selected={selected === name}
            key={name}
            onPress={() => onSelect(name)}
            style={({ pressed }) => [local.pill, pressed && local.pressed, selected === name && local.selected]}
          >
            <Svg
              fill="none"
              height={15}
              stroke={ink}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={1.7}
              viewBox={icon.viewBox}
              width={15}
            >
              {icon.paths.map((path) => (
                <Path d={path} key={path} />
              ))}
            </Svg>
            <Text style={[styles.muted, local.pillLabel, selected === name && local.selectedLabel]}>{name}</Text>
            {count > 0 && <Text style={local.count}>{count}</Text>}
          </Pressable>
        );
      })}
    </View>
  );
}

const useLocalStyles = makeThemedStyles((colors, { fonts, radii }) => ({
  // Reaches past the pane's side padding to the window's edges, over a hairline that closes the header.
  bar: {
    borderBottomColor: colors.edge,
    borderBottomWidth: 1,
    flexGrow: 0,
    marginHorizontal: -paneGutter,
  },
  count: { color: colors.textMuted, fontFamily: fonts.sans, fontSize: fontSizes.xs },
  label: { fontFamily: fonts.sans, fontSize: fontSizes.md, fontWeight: "600", paddingLeft: 7 },
  // Outside the layout and unseen, so the name's width can be read without it ever showing.
  measureClip: { height: 0, opacity: 0, overflow: "hidden", position: "absolute", width: 0 },
  measureRoom: { alignItems: "flex-start", width: 400 },
  // The desktop's tab: an icon and a word, which the chosen one raises as a bordered pill (CHG-1088).
  pill: {
    alignItems: "center",
    borderColor: "transparent",
    borderRadius: radii.md,
    borderWidth: 1,
    columnGap: 6,
    flexDirection: "row",
    height: 30,
    paddingHorizontal: 10,
  },
  pillLabel: { fontSize: fontSizes.md },
  pressed: { backgroundColor: colors.controlHover },
  selected: { backgroundColor: colors.surface, borderColor: colors.border, boxShadow: "0 1px 3px rgba(0, 0, 0, 0.1)" },
  selectedLabel: { color: colors.text, fontWeight: "600" },
  strip: { gap: 2, paddingHorizontal: paneGutter - 6 },
  tab: {
    alignItems: "center",
    borderBottomColor: "transparent",
    borderBottomWidth: 2,
    flexDirection: "row",
    minHeight: 42,
    paddingHorizontal: 10,
  },
  tabSelected: { borderBottomColor: colors.accentText },
  /** The desktop's row of tabs. */
  track: { alignItems: "center", columnGap: 4, flexDirection: "row", flexWrap: "wrap" },
}));
