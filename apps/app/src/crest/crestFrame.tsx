import type { ReactNode } from "react";
import { Text, View } from "react-native";
import { makeThemedStyles } from "../foundation/theme";
import { crestInitialOf, crestRingColorsOf } from "./crestArtRules";

/** What every drawing of a Crest takes: the Realm's name for its initial, the art's size, and its active and unreachable states. */
export type CrestFrameProps = {
  readonly isActive?: boolean;
  readonly isDimmed?: boolean;
  readonly name: string;
  readonly size: number;
};

const ringWidth = 1;

const useStyles = makeThemedStyles((colors, { fonts, radii }) => ({
  active: { borderColor: crestRingColorsOf(colors).active },
  dimmed: { opacity: 0.45 },
  initial: {
    alignItems: "center",
    backgroundColor: colors.control,
    borderRadius: radii.pill,
    fontFamily: fonts.sans,
    justifyContent: "center",
  },
  letter: { color: colors.text, fontWeight: "600" },
  ring: {
    alignItems: "center",
    borderColor: crestRingColorsOf(colors).neutral,
    borderRadius: radii.pill,
    borderWidth: ringWidth,
    justifyContent: "center",
  },
}));

/** Rings a Crest's art, or the circle with the Realm's initial when `art` is null, and marks it active or unreachable. */
export function CrestFrame({
  art,
  isActive = false,
  isDimmed = false,
  name,
  size,
}: CrestFrameProps & { art: ReactNode }) {
  const styles = useStyles();
  const frameSize = size + 2 * (ringWidth + 1);
  return (
    <View style={[styles.ring, { height: frameSize, width: frameSize }, isActive ? styles.active : null]}>
      <View style={isDimmed ? styles.dimmed : null}>
        {art ?? (
          <View style={[styles.initial, { height: size, width: size }]}>
            <Text style={[styles.letter, { fontSize: Math.max(9, Math.round(size * 0.5)) }]}>
              {crestInitialOf(name)}
            </Text>
          </View>
        )}
      </View>
    </View>
  );
}
