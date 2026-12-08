import type { RealmCrest } from "@outlore/contracts";
import { View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { Emblem, isEmblemName } from "../foundation/emblems";
import { makeThemedStyles } from "../foundation/theme";
import { crestColorsOf, shieldPath } from "./crestRules";

// Renders a Realm's Crest as a hue-colored SVG shield carrying a centered emblem (CHG-0866).

/** Props for rendering a Realm's Crest shield. */
export type CrestViewProps = {
  readonly crest: RealmCrest;
  readonly isActive?: boolean;
  readonly isDimmed?: boolean;
  readonly size?: number;
};

const useStyles = makeThemedStyles((colors, { radii }) => ({
  activeRing: {
    borderColor: colors.accent,
    borderRadius: radii.pill,
    borderWidth: 1.5,
  },
  dimmed: {
    opacity: 0.45,
  },
  emblemOverlay: {
    alignItems: "center",
    bottom: 0,
    justifyContent: "center",
    left: 0,
    position: "absolute",
    right: 0,
    top: 0,
  },
  frame: {
    alignItems: "center",
    justifyContent: "center",
  },
}));

/** Draws a Realm's shield plate in its hue with its centered emblem, active ring, and dimmed unreachable state. */
export function CrestView({ crest, isActive = false, isDimmed = false, size = 24 }: CrestViewProps) {
  const styles = useStyles();
  const { fill, ink, stroke } = crestColorsOf(crest.hue);
  const emblemName = isEmblemName(crest.emblem) ? crest.emblem : "compass";
  const emblemSize = Math.max(10, Math.round(size * 0.52));
  const frameSize = size + 4;

  return (
    <View
      style={[
        styles.frame,
        { height: frameSize, width: frameSize },
        isActive ? styles.activeRing : null,
        isDimmed ? styles.dimmed : null,
      ]}
    >
      <Svg fill="none" height={size} viewBox="0 0 24 24" width={size}>
        <Path d={shieldPath} fill={fill} stroke={stroke} strokeLinejoin="round" strokeWidth={1.4} />
      </Svg>
      <View pointerEvents="none" style={styles.emblemOverlay}>
        <Emblem name={emblemName} size={emblemSize} tint={ink} />
      </View>
    </View>
  );
}
