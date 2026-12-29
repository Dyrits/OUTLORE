import type { MissionState } from "@outlore/contracts";
import { Fragment, type ReactNode, useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, Text, TextInput, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { agoOf } from "../../foundation/formatting";
import { rowTintsOf } from "../../foundation/rowTints";
import { fontSizes, makeThemedStyles, outlineOf, roundOf, stateLabels, useTheme } from "../../foundation/theme";
import { Button } from "../../ui/button";
import { FoldChevron } from "../../ui/foldChevron";
import { handCursor, isHovered, tooltipOf } from "../../ui/pointer";
import { listRowIdOf, listSearchIdOf } from "./listFocusIds";
import { rowCurrentPropsOf } from "./rowCurrent";
import { chooseStatusChoices, type PanelListName, toggledStatusesOf, useStatusChoices } from "./statusChoices";
import { newsOf, type PanelRow, panelEmptinessOf, statusGroupsOf, statusOrder } from "./statusGroups";

/** What a panel list is given: its rows, whose choices it keeps, and what opening a row does. */
export type PanelListProps = {
  readonly listName: PanelListName;
  readonly rows: ReadonlyArray<PanelRow>;
  readonly onOpen: (id: string) => void;
  readonly selectedId: string | null;
  /** What the list says when it is given no row. */
  readonly emptyText: string;
  readonly header?: ReactNode;
  /** Puts something around a row, such as its secondary-click menu. */
  readonly wrapRow?: (id: string, row: ReactNode) => ReactNode;
  /** Hears the shown statuses, at first and when they change, so that a caller can read Archived rows only when shown. */
  readonly onShownChange?: (statuses: ReadonlyArray<MissionState>) => void;
};

/**
 * Rows grouped by status under headings that count and fold, below a search field, a filter that shows or hides
 * statuses; what is shown and folded is kept on this device for each list. The search field and each row carry the ids
 * that the focus finds them by (realm-workspaces, task 63).
 */
export function PanelList({
  emptyText,
  header,
  listName,
  onOpen,
  onShownChange,
  rows,
  selectedId,
  wrapRow = (_, row) => row,
}: PanelListProps) {
  const { colors } = useTheme();
  const styles = usePanelListStyles();
  const choices = useStatusChoices(listName);
  const [search, setSearch] = useState("");
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const hearShown = useRef(onShownChange);
  hearShown.current = onShownChange;
  useEffect(() => {
    hearShown.current?.(choices.shown);
  }, [choices.shown]);
  const view = { foldedStatuses: choices.folded, search, shownStatuses: choices.shown };
  const emptiness = panelEmptinessOf(rows, view);
  const isSearching = search.trim() !== "";
  const now = Date.now();
  return (
    <View style={styles.list}>
      {header}
      <View style={styles.bar}>
        <TextInput
          accessibilityLabel="Search this list"
          nativeID={listSearchIdOf(listName)}
          onChangeText={setSearch}
          placeholder="Search…"
          placeholderTextColor={colors.textMuted}
          style={styles.search}
          value={search}
        />
        <Pressable
          {...tooltipOf("Filter statuses")}
          accessibilityLabel="Filter statuses"
          accessibilityRole="button"
          aria-expanded={isFilterOpen}
          onPress={() => setIsFilterOpen(!isFilterOpen)}
          style={(state) => [styles.filterButton, (isFilterOpen || isHovered(state)) && styles.hovered]}
        >
          <Svg
            fill="none"
            height={16}
            stroke={colors.textSecondary}
            strokeLinecap="round"
            viewBox="0 0 24 24"
            width={16}
          >
            <Path d="M4 6h16M7 12h10M10 18h4" strokeWidth={2} />
          </Svg>
        </Pressable>
      </View>
      {isFilterOpen && (
        <View style={styles.filter}>
          {statusOrder.map((status) => {
            const isShown = choices.shown.includes(status);
            const toggleStatus = () =>
              chooseStatusChoices(listName, { ...choices, shown: toggledStatusesOf(choices.shown, status) });
            return (
              <Pressable
                accessibilityLabel={`Show ${stateLabels[status]}`}
                accessibilityRole="checkbox"
                aria-checked={isShown}
                key={status}
                onPress={toggleStatus}
                style={(state) => [styles.option, isHovered(state) && styles.hovered]}
              >
                <Text style={styles.check}>{isShown ? "✓" : ""}</Text>
                <Text style={styles.title}>{stateLabels[status]}</Text>
              </Pressable>
            );
          })}
        </View>
      )}
      <ScrollView contentContainerStyle={styles.groups} style={styles.scroll}>
        {emptiness === "no-rows" && <Text style={styles.empty}>{emptyText}</Text>}
        {emptiness === "all-hidden" && (
          <View style={styles.emptyBlock}>
            <Text style={styles.empty}>Every status here is hidden.</Text>
            <Button isPrimary={false} label="Open the filter" onPress={() => setIsFilterOpen(true)} />
          </View>
        )}
        {emptiness === "no-match" && (
          <View style={styles.emptyBlock}>
            <Text style={styles.empty}>Nothing matches your search.</Text>
            <Button isPrimary={false} label="Clear" onPress={() => setSearch("")} />
          </View>
        )}
        {/* Every heading and row is a sibling under one parent, so a row whose status changes stays mounted and keeps
            what it was asking. */}
        {statusGroupsOf(rows, view).flatMap((group, position) => [
          <Pressable
            accessibilityLabel={`${stateLabels[group.status]}, ${group.rows.length}`}
            accessibilityRole="button"
            aria-expanded={!group.isFolded}
            // A search holds every group open, so a press would only change what shows after it.
            disabled={isSearching}
            key={`heading:${group.status}`}
            onPress={() =>
              chooseStatusChoices(listName, { ...choices, folded: toggledStatusesOf(choices.folded, group.status) })
            }
            style={(state) => [
              styles.heading,
              position > 0 && styles.nextHeading,
              !isSearching && isHovered(state) && styles.hovered,
            ]}
          >
            <FoldChevron color={colors.textMuted} isOpen={!group.isFolded} size={14} />
            <Text style={styles.headingText}>{stateLabels[group.status]}</Text>
            <Text style={styles.meta}>{group.rows.length}</Text>
          </Pressable>,
          ...(group.isFolded ? [] : group.rows).map((row) => (
            <Fragment key={row.id}>
              {wrapRow(
                row.id,
                <Row
                  focusId={listRowIdOf(listName, row.id)}
                  isSelected={row.id === selectedId}
                  now={now}
                  onOpen={onOpen}
                  row={row}
                />,
              )}
            </Fragment>
          )),
        ])}
      </ScrollView>
    </View>
  );
}

function Row({
  focusId,
  isSelected,
  now,
  onOpen,
  row,
}: {
  /** The id the list gives the focus to by, when the row is the one just left open. */
  focusId: string;
  isSelected: boolean;
  now: number;
  onOpen: (id: string) => void;
  row: PanelRow;
}) {
  const styles = usePanelListStyles();
  const news = newsOf(row.news);
  const age = agoOf(row.at, now);
  return (
    <Pressable
      {...rowCurrentPropsOf(isSelected)}
      accessibilityLabel={[row.title, row.context, news, age].filter(Boolean).join(", ")}
      accessibilityRole="button"
      nativeID={focusId}
      onPress={() => onOpen(row.id)}
      style={(state) => [styles.row, isHovered(state) && styles.hovered, isSelected && styles.selected]}
    >
      <View style={styles.line}>
        <Text numberOfLines={1} style={[styles.title, styles.grow]}>
          {row.title}
        </Text>
        <Text style={styles.meta}>{age}</Text>
      </View>
      {row.context !== undefined && (
        <Text numberOfLines={1} style={styles.context}>
          {row.context}
        </Text>
      )}
      {news !== null && (
        <Text numberOfLines={1} style={styles.meta}>
          {news}
        </Text>
      )}
    </Pressable>
  );
}

const usePanelListStyles = makeThemedStyles((colors, { fonts, isCompact, outlineWidth, radii }) => {
  const text = { color: colors.text, fontFamily: fonts.sans, fontSize: fontSizes.md };
  const muted = { color: colors.textMuted, fontFamily: fonts.sans, fontSize: fontSizes.sm };
  const field = { ...outlineOf(colors, outlineWidth), ...roundOf(radii), backgroundColor: colors.control };
  return {
    bar: { alignItems: "center", flexDirection: "row", gap: 6, paddingHorizontal: 8, paddingVertical: 6 },
    check: { ...text, width: 14 },
    context: { ...muted, color: colors.textDim, fontSize: fontSizes.xs },
    empty: { ...muted, textAlign: "center" },
    emptyBlock: { alignItems: "center", gap: 10 },
    filter: { ...field, backgroundColor: colors.canvas, marginHorizontal: 8, padding: 4 },
    filterButton: { ...field, ...handCursor, alignItems: "center", justifyContent: "center", width: 34 },
    groups: { paddingBottom: 12, paddingHorizontal: 8, paddingTop: 4 },
    grow: { flex: 1 },
    heading: { ...handCursor, alignItems: "center", borderRadius: radii.sm, flexDirection: "row", gap: 6, padding: 4 },
    headingText: { ...muted, fontWeight: "600", textTransform: "uppercase" },
    hovered: { backgroundColor: rowTintsOf(colors).hovered },
    line: { alignItems: "center", flexDirection: "row", gap: 8 },
    list: { flex: 1, minHeight: 0 },
    meta: muted,
    nextHeading: { marginTop: 8 },
    option: { ...handCursor, borderRadius: radii.sm, flexDirection: "row", gap: 8, padding: 6 },
    row: { ...handCursor, borderRadius: radii.md, gap: 2, paddingHorizontal: 8, paddingVertical: isCompact ? 3 : 6 },
    scroll: { flex: 1 },
    search: { ...field, ...text, flex: 1, minWidth: 0, paddingHorizontal: 10, paddingVertical: 6 },
    selected: { backgroundColor: rowTintsOf(colors).selected },
    title: { ...text, fontWeight: "500" },
  };
});
