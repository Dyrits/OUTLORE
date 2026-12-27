import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Text } from "react-native";
import { countedOf } from "../foundation/labels";
import { useStyles } from "../foundation/styles";
import { fontSizes, useTheme } from "../foundation/theme";
import type { CommentableProps } from "./commentable";
import { excerptOf, selectionQuoteOf } from "./comments";
import { CommentBox } from "./commentViews";
import { MessageHoverProvider } from "./messageActions";
import { actionsShownOf, cannotHoverOf, subscribeCannotHover } from "./messageActionsShown";
import { useComments } from "./useComments";

const subscribeHover = (onChange: () => void) =>
  subscribeCannotHover(
    globalThis.matchMedia === undefined ? void 0 : (query) => globalThis.matchMedia(query),
    onChange,
  );
const readCannotHover = () => cannotHoverOf((query) => globalThis.matchMedia?.(query).matches);

// The same column a React Native view is on the web, so wrapping a card in a plain element changes no layout.
const column = {
  alignItems: "stretch",
  display: "flex",
  flexDirection: "column",
  flexShrink: 1,
  minWidth: 0,
  position: "relative",
} as const;

// Plain elements hold their words as values: the React Native rules refuse text written inside a tag.
const labels = { message: "Comment", selection: "Comment on selection" } as const;

/** A passage the owner selected inside the card, and where its button goes, measured from the card's corner. */
type Selected = { left: number; quote: string; top: number };

/**
 * A message that can be commented on: a Comment button on its corner while the pointer is on it or it has focus.
 * The same hover shows the message's own action icons (Reply, Copy) under it.
 * A button also stands beside any passage the owner selects in it.
 * A comment opens a small field under the card.
 */
export function Commentable({ about, children, messageId, text }: CommentableProps) {
  const styles = useStyles();
  const {
    colors,
    style: { fonts, radii, textScale },
  } = useTheme();
  const buttonLook = {
    background: colors.control,
    border: `1px solid ${colors.edge}`,
    borderRadius: radii.md,
    color: colors.text,
    cursor: "pointer",
    fontFamily: fonts.sans,
    fontSize: Math.round(fontSizes.sm * textScale),
    fontWeight: 600,
    padding: "2px 8px",
    position: "absolute",
    zIndex: 2,
  } as const;
  const comments = useComments();
  const container = useRef<HTMLDivElement>(null);
  const [isShown, setIsShown] = useState(false);
  const [selected, setSelected] = useState<Selected | null>(null);
  const [writing, setWriting] = useState<{ isSelection: boolean; quote: string } | null>(null);
  const hasSelection = selected !== null;
  useEffect(() => {
    if (!hasSelection) return;
    // The button follows the selection away: once nothing is selected, there is no passage to comment on.
    const onChange = () => {
      if (window.getSelection()?.isCollapsed === true) setSelected(null);
    };
    document.addEventListener("selectionchange", onChange);
    return () => document.removeEventListener("selectionchange", onChange);
  }, [hasSelection]);
  const waiting = comments?.countOf(messageId) ?? 0;
  const readSelection = () => {
    const selection = window.getSelection();
    const card = container.current;
    if (comments === null || selection === null || card === null || selection.isCollapsed || selection.rangeCount === 0)
      return;
    // A selection that began or ended outside this card is another card's, or a mix of several.
    if (!card.contains(selection.anchorNode) || !card.contains(selection.focusNode)) return;
    const quote = selectionQuoteOf(selection.toString());
    if (quote === "") return;
    const range = selection.getRangeAt(0).getBoundingClientRect();
    const box = card.getBoundingClientRect();
    setSelected({ left: Math.max(0, range.left - box.left), quote, top: range.bottom - box.top + 6 });
  };
  const open = (isSelection: boolean, quote: string) => {
    setWriting({ isSelection, quote });
    setSelected(null);
    window.getSelection()?.removeAllRanges();
  };
  const isCornerShown = isShown && writing === null;
  // A touch screen cannot hover, so its action icons stay shown whatever focus and the pointer do, updating if input changes.
  const cannotHover = useSyncExternalStore(subscribeHover, readCannotHover, () => false);
  return (
    <MessageHoverProvider value={actionsShownOf({ cannotHover, isHovered: isShown })}>
      {/* biome-ignore lint/a11y/noStaticElementInteractions: hovering and selecting have no semantic element; the buttons inside are the way to comment, with the keyboard too. */}
      <div
        onBlur={() => setIsShown(false)}
        onFocus={() => setIsShown(true)}
        onMouseEnter={() => setIsShown(true)}
        onMouseLeave={() => setIsShown(false)}
        onMouseUp={readSelection}
        ref={container}
        style={column}
      >
        {children}
        {comments !== null && (
          <div
            style={{
              ...buttonLook,
              background: colors.control,
              display: "flex",
              gap: 6,
              opacity: isCornerShown ? 1 : 0,
              // Unseen, it must not catch the pointer: it hangs over the neighbouring card's edge.
              pointerEvents: isCornerShown ? "auto" : "none",
              right: 10,
              top: -12,
            }}
          >
            {comments !== null && (
              <button
                aria-label="Comment on this message"
                onClick={() => open(false, excerptOf(text))}
                style={{ ...buttonLook, background: "transparent", border: "none", padding: 0, position: "static" }}
                type="button"
              >
                {labels.message}
              </button>
            )}
          </div>
        )}
        {selected !== null && (
          <button
            // The selection must outlive the press, so the pointer going down on the button does not clear it.
            onClick={() => open(true, selected.quote)}
            onMouseDown={(event) => event.preventDefault()}
            style={{ ...buttonLook, left: selected.left, top: selected.top, zIndex: 3 }}
            type="button"
          >
            {labels.selection}
          </button>
        )}
        {writing !== null && (
          <CommentBox
            onCancel={() => setWriting(null)}
            onSave={(note) => {
              comments?.add({ about, isSelection: writing.isSelection, messageId, note, quote: writing.quote });
              setWriting(null);
            }}
            quote={writing.quote}
            saveLabel="Add comment"
          />
        )}
        {waiting > 0 && <Text style={styles.link}>{countedOf(waiting, "comment")} waiting</Text>}
      </div>
    </MessageHoverProvider>
  );
}
