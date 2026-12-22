import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { ShownScope } from "./shownScope";

/** A layer that stays mounted while it is away, so its drafts and folds are there on the way back. */
export function ParkedLayer({ children, isShown }: { children: ReactNode; isShown: boolean }) {
  return (
    <View style={isShown ? local.fill : local.parked}>
      <ShownScope isShown={isShown}>{children}</ShownScope>
    </View>
  );
}

const local = StyleSheet.create({
  fill: { flex: 1 },
  // Out of sight and out of the layout, but mounted.
  parked: { display: "none" },
});
