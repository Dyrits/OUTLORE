import type { ReactNode } from "react";
import { Text, View } from "react-native";
import { makeThemedStyles } from "../foundation/theme";
import { crestInitialOf } from "./crestArtRules";

/** What every drawing of a Crest takes: the Realm's name for its initial, the art's size, and its unreachable state. */
export type CrestFrameProps = {
  readonly isDimmed?: boolean;
  readonly name: string;
  readonly size: number;
};

const useStyles = makeThemedStyles((colors, { fonts, radii }) => ({
  dimmed: { opacity: 0.45 },
  frame: {
    alignItems: "center",
    justifyContent: "center",
  },
  initial: {
    alignItems: "center",
    backgroundColor: colors.control,
    borderRadius: radii.pill,
    fontFamily: fonts.sans,
    justifyContent: "center",
  },
  letter: { color: colors.text, fontWeight: "600" },
}));

/** Draws a Crest's art, or the circle with the Realm's initial when `art` is null, and dims it when unreachable. */
export function CrestFrame({ art, isDimmed = false, name, size }: CrestFrameProps & { art: ReactNode }) {
  const styles = useStyles();
  return (
    <View style={[styles.frame, { height: size, width: size }, isDimmed ? styles.dimmed : null]}>
      {art ?? (
        <View style={[styles.initial, { height: size, width: size }]}>
          <Text style={[styles.letter, { fontSize: Math.max(9, Math.round(size * 0.5)) }]}>{crestInitialOf(name)}</Text>
        </View>
      )}
    </View>
  );
}
