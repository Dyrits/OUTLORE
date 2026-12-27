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

// The same drawings the chips, the pane strip and the bottom bar give these things.
const tabIcons = {
  Companions: chipIcons.companion,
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
      {/* The name, drawn off sight once to learn how wide it is. */}
      <Text
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        numberOfLines={1}
        onLayout={(event) => setLabelWidth(Math.ceil(event.nativeEvent.layout.width))}
        pointerEvents="none"
        style={[local.label, local.measure]}
      >
        {name}
      </Text>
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
  isTouch = false,
  names,
  onSelect,
  selected,
}: {
  isTouch?: boolean;
  names: ReadonlyArray<Name>;
  onSelect: (name: Name) => void;
  selected: Name;
}) {
  const styles = useStyles();
  const local = useLocalStyles();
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
      {names.map((name) => (
        <Pressable
          accessibilityRole="tab"
          accessibilityState={{ selected: selected === name }}
          key={name}
          onPress={() => onSelect(name)}
          style={[local.pill, selected === name && local.selected]}
        >
          <Text style={[styles.muted, local.pillLabel, selected === name && local.selectedLabel]}>{name}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const useLocalStyles = makeThemedStyles((colors, { fonts }) => ({
  // Reaches past the pane's side padding to the window's edges, over a hairline that closes the header.
  bar: {
    borderBottomColor: colors.edge,
    borderBottomWidth: 1,
    flexGrow: 0,
    marginHorizontal: -paneGutter,
  },
  label: { fontFamily: fonts.sans, fontSize: fontSizes.md, fontWeight: "600", paddingLeft: 7 },
  // Outside the layout and unseen, so the name's width can be read without it ever showing.
  measure: { opacity: 0, position: "absolute" },
  // The desktop's tab: a word over a rule, which the chosen one draws in the accent (CHG-1064).
  pill: { borderBottomColor: "transparent", borderBottomWidth: 2, paddingHorizontal: 2, paddingVertical: 7 },
  pillLabel: { fontSize: fontSizes.md },
  selected: { borderBottomColor: colors.accentText },
  selectedLabel: { color: colors.text },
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
  /** The desktop's row of tabs, over a hairline that closes the header. */
  track: {
    alignSelf: "stretch",
    borderBottomColor: colors.border,
    borderBottomWidth: 1,
    columnGap: 18,
    flexDirection: "row",
    flexWrap: "wrap",
  },
}));
