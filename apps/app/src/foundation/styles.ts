import { controlStylesOf } from "./controlStyles";
import { messageStylesOf } from "./messageStyles";
import { makeThemedStyles } from "./theme";
import { treeStylesOf } from "./treeStyles";

/** Reactive hook returning the shared styles every screen uses, updated in place when the Realm theme changes. */
export const useStyles = makeThemedStyles((colors) => ({
  ...controlStylesOf(colors),
  ...messageStylesOf(colors),
  ...treeStylesOf(colors),
}));
