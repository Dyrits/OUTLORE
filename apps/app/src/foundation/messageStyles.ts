import type { Palette } from "./palettes";
import { fontSizes, outlineOf, roundOf } from "./theme";
import type { ThemeStyle } from "./themeStyle";
import { webStyleOf } from "./webStyle";

/** Builds the shared look of conversations from a reactive palette. */
export const messageStylesOf = (colors: Palette, { fonts, outlineWidth, radii }: ThemeStyle) => {
  const outline = outlineOf(colors, outlineWidth);
  return {
    /** An agent's words lie on the pane itself, with no box around them (CHG-1064). */
    // The padding keeps the search ring off the words and the Comment button off the writer's name.
    agentReply: { flexShrink: 1, gap: 6, paddingHorizontal: 8, paddingVertical: 8 },
    /** A quest's answer in a channel: a rule at its left sets another thread's words apart. */
    agentReplyFromQuest: { borderLeftColor: colors.border, borderLeftWidth: 2, paddingLeft: 12 },
    anchoredReplies: { marginTop: 6 },
    /** The small gold button at a card's top right corner that opens the quest it speaks of. */
    cardCornerButton: {
      ...roundOf(radii),
      alignItems: "center",
      backgroundColor: colors.cornerButton,
      height: 34,
      justifyContent: "center",
      position: "absolute",
      right: 12,
      top: 10,
      width: 34,
    },
    cardCornerButtonInline: { flexShrink: 0, position: "relative", right: 0, top: 0 },
    cardWithCorner: { paddingRight: 58 },
    /** The message box: a rounded field with the text above and, under it, what the message carries and runs on. */
    composer: { gap: 4, paddingBottom: 8 },
    /** Pickers on a row of their own, at its right: under the Companions panel while the message box is put away. */
    composerAccessory: {
      alignItems: "center",
      columnGap: 12,
      flexDirection: "row",
      flexWrap: "wrap",
      justifyContent: "flex-end",
      paddingHorizontal: 16,
    },
    composerActions: { alignItems: "center", flexDirection: "row", flexShrink: 0, gap: 8, marginLeft: "auto" },
    /** The box's second row: the file button, what the message runs on, then dictation and send at the right. */
    composerBar: { alignItems: "center", columnGap: 8, flexDirection: "row" },
    composerChips: {
      alignItems: "center",
      columnGap: 12,
      flex: 1,
      flexDirection: "row",
      flexWrap: "wrap",
      minWidth: 0,
    },
    composerField: { justifyContent: "center", minHeight: 32 },
    composerInput: {
      color: colors.text,
      fontFamily: fonts.sans,
      fontSize: fontSizes.base,
      lineHeight: 20,
      maxHeight: 200,
      paddingHorizontal: 8,
      paddingVertical: 6,
      // Web only: no ring when focused; the pill around it is the field.
      ...webStyleOf({ outlineStyle: "none" }),
    },
    composerPill: {
      ...outline,
      backgroundColor: colors.canvas,
      borderRadius: 14,
      paddingHorizontal: 8,
      paddingVertical: 6,
      rowGap: 4,
    },
    composerPillOneRow: { alignItems: "flex-end", columnGap: 8, flexDirection: "row" },
    /** An owner's message and the Companions' answers to it, drawn as one exchange: a soft frame the cards sit in. */
    exchangeFrame: {
      alignItems: "stretch",
      alignSelf: "stretch",
      borderColor: colors.border,
      borderRadius: radii.xl,
      borderWidth: 1,
      marginVertical: 8,
      paddingHorizontal: 10,
      paddingVertical: 4,
    },
    /** A conversation's messages, kept clear of the scrollbar that shows over their right edge. */
    feed: { paddingRight: 16 },
    /** The card of a system, thread or owner message: an outline, with a background that tells who wrote it. */
    messageCard: {
      ...outline,
      ...roundOf(radii),
      flexShrink: 1,
      gap: 4,
      paddingHorizontal: 14,
      paddingVertical: 10,
    },
    messageCardNotice: { backgroundColor: colors.surface, gap: 8 },
    messageCardThread: { backgroundColor: colors.successSoft },
    messageCardUser: {
      backgroundColor: colors.bubbleUser,
      borderBottomRightRadius: radii.sm,
      // A faint hairline keeps the bubble apart where a theme's fill is close to its page.
      borderColor: colors.border,
      borderRadius: radii.xl,
    },
    /** A message card and the reply lines anchored beneath it share one column so their edges align. */
    messageGroup: {
      alignItems: "stretch",
      alignSelf: "flex-start",
      flexDirection: "column",
      marginVertical: 6,
      maxWidth: "92%",
    },
    messageGroupAgent: { alignSelf: "stretch", marginTop: 12, maxWidth: "100%" },
    messageGroupUser: { alignSelf: "flex-end" },
    messageRow: { alignItems: "flex-start", flexDirection: "row", gap: 10, marginVertical: 6, maxWidth: "92%" },
    /** An agent's reply spans the row. */
    messageRowAgent: {
      alignItems: "stretch",
      alignSelf: "stretch",
      flexDirection: "column",
      marginTop: 12,
      maxWidth: "100%",
    },
    messageRowUser: { alignSelf: "flex-end" },
    noticeHeader: {
      alignItems: "center",
      borderBottomColor: colors.border,
      borderBottomWidth: 1,
      flexDirection: "row",
      gap: 8,
      paddingBottom: 8,
    },
    noticeMetadata: { columnGap: 8, flex: 1, flexWrap: "wrap", rowGap: 2 },
    question: {
      ...roundOf(radii),
      backgroundColor: colors.warningSoft,
      borderColor: colors.danger,
      borderWidth: 1,
      gap: 8,
      padding: 14,
    },
    questionLine: { alignSelf: "flex-start", gap: 2, marginVertical: 6, maxWidth: "90%" },
    questionText: { color: colors.text, fontFamily: fonts.sans, fontSize: fontSizes.base, fontWeight: "600" },
    /** Under a message: what it used or when it was sent on the left, its action icons on the right. */
    replyFooter: { alignItems: "center", flexDirection: "row", justifyContent: "space-between", minHeight: 20 },
    /** The composer's send and stop button: an accent stamp holding its icon in `onAccent`, which reads on the accent in every theme. */
    sendButton: {
      alignItems: "center",
      backgroundColor: colors.accent,
      borderColor: colors.edge,
      borderRadius: 10,
      borderWidth: 1,
      height: 32,
      justifyContent: "center",
      width: 32,
    },
    senderHeader: { alignItems: "baseline", flexDirection: "row", gap: 8 },
    senderName: { color: colors.text, fontFamily: fonts.sans, fontSize: fontSizes.md, fontWeight: "700" },
    senderTime: { color: colors.textDim, fontFamily: fonts.sans, fontSize: fontSizes.sm },
    stepsCount: { color: colors.textSecondary, fontFamily: fonts.sans, fontSize: fontSizes.md, fontWeight: "600" },
    /** The line that opens or closes a turn's steps, and the working indicator's row. */
    stepsHeader: { alignItems: "center", alignSelf: "flex-start", flexDirection: "row", gap: 8, marginVertical: 6 },
    stepsList: {
      alignItems: "flex-start",
      borderLeftColor: colors.border,
      borderLeftWidth: 1,
      gap: 6,
      marginLeft: 6,
      paddingLeft: 12,
    },
    stepText: { color: colors.textMuted, fontFamily: fonts.sans, fontSize: fontSizes.md, fontStyle: "italic" },
    /** The message a thread hangs from, pinned above its own messages: a quiet card, read-only. */
    threadRoot: {
      alignSelf: "stretch",
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderRadius: radii.md,
      borderWidth: 1,
      gap: 4,
      marginVertical: 6,
      opacity: 0.9,
      padding: 12,
    },
    /** The line under the root that counts the replies, with a rule either side as in Slack's thread panel. */
    threadRootDivider: { alignItems: "center", alignSelf: "stretch", flexDirection: "row", gap: 10, marginVertical: 8 },
    threadRootRule: { backgroundColor: colors.border, flex: 1, height: 1 },
    /** The line naming who wrote a reply: the provider's mark, the model and the time. */
    writerHeader: { alignItems: "center", flexDirection: "row", gap: 8 },
  } as const;
};
