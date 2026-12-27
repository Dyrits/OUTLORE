import { fontSizes, makeThemedStyles } from "../foundation/theme";

/** The styles an Outpost's Quests and Rituals lists share. */
export const useChannelListStyles = makeThemedStyles((colors, { fonts }) => ({
  age: { color: colors.textMuted, fontFamily: fonts.sans, fontSize: fontSizes.sm },
  controls: { alignItems: "center", flexDirection: "row", gap: 8, paddingRight: 12 },
  // Under the name, past the state mark.
  controlsBelow: { alignSelf: "flex-start", paddingBottom: 10, paddingLeft: 50 },
  head: { alignItems: "center", flexDirection: "row", gap: 8 },
  intro: { color: colors.textMuted, flex: 1, fontFamily: fonts.sans, fontSize: fontSizes.md },
  list: { gap: 14, paddingBottom: 14, paddingHorizontal: 8, paddingTop: 10 },
  page: { flex: 1 },
  rowError: { paddingBottom: 10, paddingHorizontal: 14 },
  search: { flex: 1, minWidth: 0 },
  touchList: { paddingHorizontal: 12 },
}));
