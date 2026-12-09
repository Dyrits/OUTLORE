import { controlStylesOf } from "./controlStyles";
import { messageStylesOf } from "./messageStyles";
import { makeThemedStyles } from "./theme";
import { treeStylesOf } from "./treeStyles";

/** Reactive hook returning the shared styles every screen uses, updated in place when the Realm theme changes. */
export const useStyles = makeThemedStyles((colors, style) => ({
  ...controlStylesOf(colors, style),
  ...messageStylesOf(colors, style),
  ...treeStylesOf(colors, style),
}));
