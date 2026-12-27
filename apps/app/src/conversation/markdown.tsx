import { lexer, type Tokens } from "marked";

/** A token of any kind: the lexer's own kinds all fit it. */
type Token = Tokens.Generic;

/** Whether a token is a list; the lexer's loose token type then narrows to the list's own fields. */
const isList = (token: Token): token is Tokens.List => token.type === "list";

/** Whether a token is a table. */
const isTable = (token: Token): token is Tokens.Table => token.type === "table";

import { Fragment, type ReactNode, useMemo } from "react";
import { Linking, Text, type TextStyle, View } from "react-native";
import { channelTextOf } from "../foundation/colorMix";
import { fontSizes, makeThemedStyles } from "../foundation/theme";
import { CopyButton } from "../ui/copyButton";
import { RunButton } from "../ui/runButton";
import { linkTargetOf, listMarkerOf, runnableCommandOf } from "./markdownRules";

const useLocalStyles = makeThemedStyles((colors, { fonts, radii }) => {
  // A veil of the text color over whatever the message sits on, so code reads apart from prose in every theme.
  const codeVeil = `rgba(${channelTextOf(colors.text).replaceAll(" ", ", ")}, 0.08)`;
  return {
    blockquote: { borderLeftColor: colors.edge, borderLeftWidth: 3, gap: 6, paddingLeft: 10 },
    bold: { fontWeight: "700" },
    codeActions: { flexDirection: "row", gap: 8, position: "absolute", right: 10, top: 10 },
    codeBlock: {
      backgroundColor: codeVeil,
      borderColor: colors.edge,
      borderRadius: radii.md,
      borderWidth: 1,
      padding: 10,
      paddingRight: 36,
    },
    codeBlockRunnable: { paddingRight: 60 },
    codeBlockText: { color: colors.text, fontFamily: fonts.mono, fontSize: fontSizes.md, lineHeight: 18 },
    codeSpan: { backgroundColor: codeVeil, fontFamily: fonts.mono, fontSize: fontSizes.md },
    deleted: { textDecorationLine: "line-through" },
    heading: { color: colors.text, fontFamily: fonts.sans, fontWeight: "700" },
    heading1: { fontSize: fontSizes.title, lineHeight: fontSizes.title + 6 },
    heading2: { fontSize: fontSizes.xl, lineHeight: fontSizes.xl + 6 },
    heading3: { fontSize: fontSizes.lg, lineHeight: fontSizes.lg + 6 },
    // A fourth level and deeper are set as the text is.
    headingMinor: { fontSize: fontSizes.base, lineHeight: fontSizes.base + 6 },
    italic: { fontStyle: "italic" },
    itemBody: { flex: 1, gap: 4 },
    itemRow: { flexDirection: "row", gap: 6 },
    link: { color: colors.accentText, textDecorationLine: "underline" },
    list: { gap: 4 },
    marker: { color: colors.textMuted, minWidth: 14, textAlign: "right" },
    root: { gap: 8 },
    rule: { backgroundColor: colors.border, height: 1 },
    table: { borderColor: colors.border, borderWidth: 1 },
    tableCell: { borderColor: colors.border, borderWidth: 0.5, flex: 1, padding: 6 },
    tableRow: { flexDirection: "row" },
    text: { color: colors.text, fontFamily: fonts.sans, fontSize: fontSizes.base, lineHeight: 21 },
  };
});

type MarkdownStyles = ReturnType<typeof useLocalStyles>;

/** The style of each inline token that wraps other inline tokens, by token type; its children are drawn inside it. */
const wrapperStyleOf = (tokenType: string, styles: MarkdownStyles): TextStyle | undefined => {
  if (tokenType === "del") return styles.deleted;
  if (tokenType === "em") return styles.italic;
  if (tokenType === "strong") return styles.bold;
  return undefined;
};

/** Inline tokens drawn as nested runs of text, so bold, code, and links sit in the same line. */
function Inline({ tokens }: { tokens: ReadonlyArray<Token> }) {
  const styles = useLocalStyles();
  return <>{tokens.map((token, index) => inlineOf(token, `${index}`, styles))}</>;
}

const inlineOf = (token: Token, key: string, styles: MarkdownStyles): ReactNode => {
  const wrapperStyle = wrapperStyleOf(token.type, styles);
  if (wrapperStyle !== void 0) {
    return (
      <Text key={key} style={wrapperStyle}>
        <Inline tokens={token.tokens ?? []} />
      </Text>
    );
  }
  if (token.type === "link") {
    const target = linkTargetOf(token.href);
    const children = <Inline tokens={token.tokens ?? []} />;
    if (target === null) return <Fragment key={key}>{children}</Fragment>;
    return (
      <Text accessibilityRole="link" key={key} onPress={() => void Linking.openURL(target)} style={styles.link}>
        {children}
      </Text>
    );
  }
  if (token.type === "codespan") {
    return (
      <Text key={key} style={styles.codeSpan}>
        {` ${token.text} `}
      </Text>
    );
  }
  if (token.type === "br") return "\n";
  if (token.type === "image") return token.text === "" ? null : token.text;
  // A text token may hold inline tokens of its own, as in a tight list item.
  if (token.tokens !== void 0) return <Inline key={key} tokens={token.tokens} />;
  return token.type === "text" || token.type === "escape" || token.type === "html" ? token.text : token.raw;
};

const Paragraph = ({ tokens }: { tokens: ReadonlyArray<Token> }) => {
  const styles = useLocalStyles();
  return (
    <Text style={styles.text}>
      <Inline tokens={tokens} />
    </Text>
  );
};

/** Runs a fenced shell code block in the conversation's inline terminal. */
export type CommandRunner = (command: string) => void;

function ListView({ list, onRunCommand }: { list: Tokens.List; onRunCommand: CommandRunner | null }) {
  const styles = useLocalStyles();
  return (
    <View style={styles.list}>
      {list.items.map((item, index) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: a reply's list never reorders.
        <View key={index} style={styles.itemRow}>
          <Text style={[styles.text, styles.marker]}>{listMarkerOf(list, index)}</Text>
          <View style={styles.itemBody}>
            <Blocks onRunCommand={onRunCommand} tokens={item.tokens} />
          </View>
        </View>
      ))}
    </View>
  );
}

function TableView({ table }: { table: Tokens.Table }) {
  const styles = useLocalStyles();
  const rows = [table.header, ...table.rows];
  return (
    <View style={styles.table}>
      {rows.map((row, rowIndex) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: a reply's table never reorders.
        <View key={rowIndex} style={styles.tableRow}>
          {row.map((cell, cellIndex) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: a reply's table never reorders.
            <View key={cellIndex} style={styles.tableCell}>
              <Text style={[styles.text, rowIndex === 0 && styles.bold]}>
                <Inline tokens={cell.tokens} />
              </Text>
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

/** The block tokens, each as the view of its kind; kinds with nothing to show, such as a blank line, draw nothing. */
const blockOf = (token: Token, key: string, onRunCommand: CommandRunner | null, styles: MarkdownStyles): ReactNode => {
  if (token.type === "paragraph" || token.type === "text")
    return <Paragraph key={key} tokens={token.tokens ?? [token]} />;
  if (token.type === "heading") {
    const size = [styles.heading1, styles.heading2, styles.heading3][token.depth - 1] ?? styles.headingMinor;
    return (
      <Text key={key} style={[styles.text, styles.heading, size]}>
        <Inline tokens={token.tokens ?? []} />
      </Text>
    );
  }
  if (isList(token)) return <ListView key={key} list={token} onRunCommand={onRunCommand} />;
  if (token.type === "code") {
    const command = onRunCommand === null ? null : runnableCommandOf(token.lang, token.text);
    return (
      <View key={key} style={[styles.codeBlock, command !== null && styles.codeBlockRunnable]}>
        <Text selectable style={styles.codeBlockText}>
          {token.text}
        </Text>
        <View style={styles.codeActions}>
          {command !== null && onRunCommand !== null && <RunButton onPress={() => onRunCommand(command)} />}
          <CopyButton label="Copy code" text={token.text} />
        </View>
      </View>
    );
  }
  if (token.type === "blockquote") {
    return (
      <View key={key} style={styles.blockquote}>
        <Blocks onRunCommand={onRunCommand} tokens={token.tokens ?? []} />
      </View>
    );
  }
  if (isTable(token)) return <TableView key={key} table={token} />;
  if (token.type === "hr") return <View key={key} style={styles.rule} />;
  if (token.type === "html") return <Paragraph key={key} tokens={[{ ...token, type: "text" }]} />;
  return null;
};

function Blocks({ onRunCommand, tokens }: { onRunCommand: CommandRunner | null; tokens: ReadonlyArray<Token> }) {
  const styles = useLocalStyles();
  return <>{tokens.map((token, index) => blockOf(token, `${index}`, onRunCommand, styles))}</>;
}

/** An agent's reply drawn as Markdown: paragraphs, lists, code, quotes, tables, and links in the guild's type. */
export function Markdown({
  onRunCommand = null,
  text,
}: {
  /** Runs a fenced shell code block in the conversation's inline terminal, or null when unavailable. */
  onRunCommand?: CommandRunner | null;
  text: string;
}) {
  const styles = useLocalStyles();
  const tokens = useMemo(() => lexer(text), [text]);
  return (
    <View style={styles.root}>
      <Blocks onRunCommand={onRunCommand} tokens={tokens} />
    </View>
  );
}
