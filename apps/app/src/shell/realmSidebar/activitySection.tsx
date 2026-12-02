import type { RealmActivity, RealmActivityRow, ThreadId } from "@outlore/contracts";
import { Pressable, Text, View } from "react-native";
import { agoOf } from "../../foundation/formatting";
import { fontSizes, fonts, makeThemedStyles, radii, stateLabels } from "../../foundation/theme";
import { handCursor, isHovered } from "../../ui/pointer";
import { StateIndicator } from "../../ui/stateMarks";

/** Props for the sidebar's Needs you and Running activity sections. */
export type ActivitySectionProps = {
  readonly activity: RealmActivity;
  readonly now?: number;
  readonly onOpenRow: (row: RealmActivityRow) => void;
  readonly selectedThreadId?: ThreadId | null;
};

const useActivityStyles = makeThemedStyles((colors) => ({
  badge: {
    alignItems: "center",
    backgroundColor: colors.controlActive,
    borderRadius: radii.pill,
    justifyContent: "center",
    minWidth: 20,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  badgeText: {
    color: colors.textSecondary,
    fontFamily: fonts.sans,
    fontSize: fontSizes.xs,
    fontWeight: "600",
  },
  body: { flex: 1, gap: 1, minWidth: 0 },
  container: { gap: 12 },
  headingCount: {
    color: colors.textMuted,
    fontFamily: fonts.sans,
    fontSize: fontSizes.xs,
    fontWeight: "600",
  },
  headingRow: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 8,
  },
  headingText: {
    color: colors.textMuted,
    fontFamily: fonts.sans,
    fontSize: fontSizes.xs,
    fontWeight: "600",
    letterSpacing: 0.4,
    textTransform: "uppercase",
  },
  list: { gap: 2 },
  meta: {
    color: colors.textMuted,
    fontFamily: fonts.sans,
    fontSize: fontSizes.xs,
  },
  row: {
    alignItems: "center",
    borderRadius: radii.md,
    flexDirection: "row",
    gap: 8,
    minHeight: 36,
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  rowHovered: { backgroundColor: colors.controlHover },
  rowSelected: { backgroundColor: colors.controlActive },
  section: { gap: 4 },
  title: {
    color: colors.text,
    fontFamily: fonts.sans,
    fontSize: fontSizes.md,
    fontWeight: "500",
  },
  titleSelected: { fontWeight: "600" },
}));

type ActivityGroupProps = {
  readonly heading: string;
  readonly now: number;
  readonly onOpenRow: (row: RealmActivityRow) => void;
  readonly rows: ReadonlyArray<RealmActivityRow>;
  readonly selectedThreadId: ThreadId | null;
  readonly shouldShowErrandBadge: boolean;
};

function ActivityGroup({ heading, now, onOpenRow, rows, selectedThreadId, shouldShowErrandBadge }: ActivityGroupProps) {
  const styles = useActivityStyles();
  if (rows.length === 0) return null;
  return (
    <View style={styles.section}>
      <View style={styles.headingRow}>
        <Text style={styles.headingText}>{heading}</Text>
        <Text style={styles.headingCount}>{rows.length}</Text>
      </View>
      <View style={styles.list}>
        {rows.map((row) => {
          const isSelected = selectedThreadId === row.threadId;
          const placeLabel = row.outpostName ?? "Borderlands";
          const relativeTime = agoOf(row.since, now);
          const errandLabel = row.errandCount === 1 ? "1 errand" : `${row.errandCount} errands`;
          const rowLabel = [
            row.title,
            stateLabels[row.state],
            placeLabel,
            relativeTime,
            ...(row.errandCount > 0 ? [errandLabel] : []),
          ].join(", ");
          return (
            <Pressable
              accessibilityLabel={rowLabel}
              accessibilityRole="button"
              accessibilityState={{ selected: isSelected }}
              key={`${row.missionId}:${row.threadId}`}
              onPress={() => onOpenRow(row)}
              style={(state) => [
                styles.row,
                handCursor,
                isHovered(state) && styles.rowHovered,
                isSelected && styles.rowSelected,
              ]}
            >
              <StateIndicator state={row.state} />
              <View style={styles.body}>
                <Text numberOfLines={1} style={[styles.title, isSelected && styles.titleSelected]}>
                  {row.title}
                </Text>
                <Text numberOfLines={1} style={styles.meta}>
                  {`${placeLabel} · ${relativeTime}`}
                </Text>
              </View>
              {shouldShowErrandBadge && row.errandCount > 0 ? (
                <View accessibilityLabel={errandLabel} style={styles.badge}>
                  <Text style={styles.badgeText}>{row.errandCount}</Text>
                </View>
              ) : null}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** Renders the Needs you and Running activity lists for the active Realm, hiding empty sections. */
export function ActivitySection({
  activity,
  now = Date.now(),
  onOpenRow,
  selectedThreadId = null,
}: ActivitySectionProps) {
  const styles = useActivityStyles();
  if (activity.needsYou.length === 0 && activity.running.length === 0) return null;
  return (
    <View style={styles.container}>
      <ActivityGroup
        heading="Needs you"
        now={now}
        onOpenRow={onOpenRow}
        rows={activity.needsYou}
        selectedThreadId={selectedThreadId}
        shouldShowErrandBadge={false}
      />
      <ActivityGroup
        heading="Running"
        now={now}
        onOpenRow={onOpenRow}
        rows={activity.running}
        selectedThreadId={selectedThreadId}
        shouldShowErrandBadge
      />
    </View>
  );
}
