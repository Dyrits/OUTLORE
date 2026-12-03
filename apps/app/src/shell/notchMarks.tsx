import Svg, { Path } from "react-native-svg";
import { crossedSwordsPaths } from "../foundation/emblems";
import { makeThemedStyles, useTheme } from "../foundation/theme";
import { errandIconPath, errandsIconPath } from "../ui/composerIcons";

/** The quest list: two crossed swords, the quest's sword and a second one passing behind it. */
export function QuestsMark() {
  const { colors } = useTheme();
  return (
    <Svg
      aria-hidden
      fill="none"
      height={16}
      stroke={colors.textSecondary}
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={1.7}
      viewBox="0 0 24 24"
      width={16}
    >
      {crossedSwordsPaths.map((path) => (
        <Path d={path} key={path} />
      ))}
    </Svg>
  );
}

/** The errand list: the errand's line with three branches, and no plus. */
export function ErrandsMark() {
  const { colors } = useTheme();
  return (
    <Svg
      aria-hidden
      fill="none"
      height={16}
      stroke={colors.textSecondary}
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={1.6}
      viewBox="0 0 20 20"
      width={16}
    >
      <Path d={errandsIconPath} />
    </Svg>
  );
}

/** The small "+" on the corner of a notch that starts something new. */
export function PlusMark() {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <Svg
      fill="none"
      height={9}
      stroke={colors.textSecondary}
      strokeLinecap="round"
      strokeWidth={1.8}
      style={styles.plus}
      viewBox="0 0 10 10"
      width={9}
    >
      <Path d="M5 1v8M1 5h8" />
    </Svg>
  );
}

/** The branch that marks an errand, as in # mentions. */
export function ErrandMark() {
  const { colors } = useTheme();
  return (
    <Svg
      fill="none"
      height={16}
      stroke={colors.textSecondary}
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={1.6}
      viewBox="0 0 20 20"
      width={16}
    >
      <Path d={errandIconPath} />
    </Svg>
  );
}

const useStyles = makeThemedStyles(() => ({
  plus: { bottom: 3, position: "absolute", right: 3 },
}));
