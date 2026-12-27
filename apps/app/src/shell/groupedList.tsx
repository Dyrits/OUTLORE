import { Children, isValidElement, type ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import { fontSizes, makeThemedStyles } from "../foundation/theme";
import { rowCurrentPropsOf } from "./panelList";

// Lists drawn as grouped cards with rows of one height: the phone's tabs, and an Outpost's quests and Rituals.

/** The rows of one card, under a label when one is given. */
export type RowSection = {
  readonly id: string;
  readonly label?: string | undefined;
  readonly rows: ReadonlyArray<{ readonly key: string; readonly node: ReactNode }>;
};

/**
 * Cards of rows, with hairlines between the rows. Every heading and row is a sibling under one parent, so a row that
 * moves to another card stays mounted and keeps what it was asking.
 */
export function RowSections({ sections }: { sections: ReadonlyArray<RowSection> }) {
  const local = useLocalStyles();
  return (
    <View>
      {sections.flatMap((section, position) => [
        section.label === undefined ? null : (
          <Text
            accessibilityRole="header"
            key={`heading:${section.id}`}
            style={[local.label, position > 0 && local.nextLabel]}
          >
            {section.label}
          </Text>
        ),
        ...section.rows.map(({ key, node }, index) => (
          <View
            key={key}
            style={[local.cell, index === 0 && local.firstCell, index === section.rows.length - 1 && local.lastCell]}
          >
            {node}
          </View>
        )),
      ])}
    </View>
  );
}

/** Rows that belong together, in one card, under a label when one is given. */
export function RowGroup({ children, label }: { children: ReactNode; label?: string | undefined }) {
  const rows = Children.toArray(children).map((child, index) => ({
    key: isValidElement(child) && child.key !== null ? child.key : String(index),
    node: child,
  }));
  return <RowSections sections={[{ id: "only", label, rows }]} />;
}

/**
 * One row of a group: a mark, a title over its note, and what stands at the right. The row is one button; `aside` is a
 * button of its own beside it, so no button sits inside another.
 */
export function GroupedRow({
  accessibilityLabel,
  aside,
  isCurrent = false,
  lead,
  note,
  noteLines = 1,
  onPress,
  title,
  trailing,
}: {
  accessibilityLabel: string;
  aside?: ReactNode;
  /** Whether what the row leads to is the one open beside the list. */
  isCurrent?: boolean;
  lead?: ReactNode;
  note?: string | undefined;
  noteLines?: number;
  onPress: () => void;
  title: string;
  trailing?: ReactNode;
}) {
  const local = useLocalStyles();
  return (
    <View style={[local.line, isCurrent && local.current]}>
      <Pressable
        accessibilityLabel={accessibilityLabel}
        accessibilityRole="button"
        {...rowCurrentPropsOf(isCurrent)}
        onPress={onPress}
        style={({ pressed }) => [local.row, pressed && local.pressed]}
      >
        {lead !== undefined && <View style={local.lead}>{lead}</View>}
        <View style={local.rowText}>
          <Text numberOfLines={1} style={local.rowTitle}>
            {title}
          </Text>
          {note !== undefined && (
            <Text numberOfLines={noteLines} style={local.note}>
              {note}
            </Text>
          )}
        </View>
        {trailing !== undefined && <View style={local.trailing}>{trailing}</View>}
      </Pressable>
      {aside}
    </View>
  );
}

const useLocalStyles = makeThemedStyles((colors, { fonts, isCompact, radii }) => ({
  cell: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderTopWidth: 1,
    overflow: "hidden",
  },
  current: { backgroundColor: colors.accentSoft },
  firstCell: { borderTopLeftRadius: radii.xl, borderTopRightRadius: radii.xl },
  label: {
    color: colors.textMuted,
    fontFamily: fonts.sans,
    fontSize: fontSizes.md,
    fontWeight: "600",
    marginBottom: 6,
  },
  lastCell: { borderBottomLeftRadius: radii.xl, borderBottomRightRadius: radii.xl, borderBottomWidth: 1 },
  lead: { alignItems: "center", justifyContent: "center", width: 24 },
  line: { alignItems: "center", flexDirection: "row" },
  nextLabel: { marginTop: 14 },
  note: { color: colors.textMuted, fontFamily: fonts.sans, fontSize: fontSizes.md },
  pressed: { backgroundColor: colors.controlHover },
  row: {
    alignItems: "center",
    flex: 1,
    flexDirection: "row",
    gap: 12,
    minHeight: isCompact ? 48 : 60,
    padding: isCompact ? 6 : 10,
    paddingLeft: 14,
  },
  rowText: { flex: 1, gap: 2, minWidth: 0 },
  rowTitle: { color: colors.text, fontFamily: fonts.sans, fontSize: fontSizes.base, fontWeight: "600" },
  trailing: { alignItems: "center", flexDirection: "row", gap: 8, paddingRight: 4 },
}));
