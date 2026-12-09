import { View } from "react-native";
import { makeThemedStyles } from "../foundation/theme";

// The dot that says a Realm needs the owner (realm-workspaces, Batch 5), at the top corner of its Crest, apart from the
// unreachable mark at the bottom one.

/** Where the mark sits: on a Crest of the pill, or on the small Crest of a bar: the tucked sidebar toggle or the narrow header. */
export type AttentionMarkPlace = "pill" | "small";

const useStyles = makeThemedStyles((colors, { radii }) => {
  const mark = { backgroundColor: colors.warning, borderRadius: radii.pill, borderWidth: 1.5 };
  return {
    pill: { ...mark, borderColor: colors.surface, height: 9, position: "absolute", right: 0, top: 0, width: 9 },
    small: { ...mark, borderColor: colors.page, height: 7, position: "absolute", right: -2, top: -2, width: 7 },
  };
});

/** Marks the Crest it is drawn over as one whose Realm needs the owner. */
export function AttentionMark({ place }: { readonly place: AttentionMarkPlace }) {
  const styles = useStyles();
  return <View style={styles[place]} testID="crest-needs-owner" />;
}
