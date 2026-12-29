import Svg, { Path } from "react-native-svg";
import { crossedSwordsPaths } from "../foundation/emblems";
import { chipIcons } from "../ui/chips";
import { errandsIconPath } from "../ui/composerIcons";

/** A tab's drawing: the outlines it is made of, and the box they are drawn in. */
export type TabIcon = { readonly paths: ReadonlyArray<string>; readonly viewBox: string };

// The same drawings the chips and the bottom bar give these things.
export const tabIcons = {
  Companions: chipIcons.companion,
  Details: { paths: ["M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16z", "M12 11v5", "M12 8h.01"], viewBox: "0 0 24 24" },
  Errand: chipIcons.errand,
  Errands: { paths: [errandsIconPath], viewBox: "0 0 20 20" },
  History: { paths: ["M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16z", "M12 8v4l3 2"], viewBox: "0 0 24 24" },
  Journal: { paths: ["M6 4h12v16H6z", "M9 9h6", "M9 13h6", "M9 17h3"], viewBox: "0 0 24 24" },
  Lore: { paths: ["M5 5a2 2 0 0 1 2-2h12v15H7a2 2 0 0 0-2 2z", "M5 20a2 2 0 0 0 2 1h12v-3"], viewBox: "0 0 24 24" },
  Missives: { paths: ["M4 5h16v11H10l-4 4v-4H4z"], viewBox: "0 0 24 24" },
  Outpost: chipIcons.outpost,
  Quest: chipIcons.quest,
  Quests: { paths: crossedSwordsPaths, viewBox: "0 0 24 24" },
  Ritual: chipIcons.ritual,
  Rituals: chipIcons.ritual,
} satisfies Record<string, TabIcon>;

/** The names a pane's tab can carry, each drawn as an icon on a phone. */
export type TabName = keyof typeof tabIcons;

/** A tab's drawing, at the size and in the ink of what it stands in. */
export function TabMark({ name, size, tint }: { name: TabName; size: number; tint: string }) {
  const icon = tabIcons[name];
  return (
    <Svg
      fill="none"
      height={size}
      stroke={tint}
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={1.7}
      viewBox={icon.viewBox}
      width={size}
    >
      {icon.paths.map((path) => (
        <Path d={path} key={path} />
      ))}
    </Svg>
  );
}
