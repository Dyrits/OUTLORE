import type { RealmActivity, RealmActivityRow, ThreadId } from "@outlore/contracts";
import { Pressable, Text, View } from "react-native";
import { agoOf } from "../../foundation/formatting";
import { fontSizes, makeThemedStyles, stateLabels } from "../../foundation/theme";
import { handCursor, isHovered } from "../../ui/pointer";
import { StateIndicator } from "../../ui/stateMarks";

/** Props for the sidebar's Needs you and Running activity sections. */
export type ActivitySectionProps = {
  readonly activity: RealmActivity;
  readonly now?: number;
  readonly onOpenRow: (row: RealmActivityRow) => void;
  readonly selectedThreadId?: ThreadId | null;
};

const useActivityStyles = makeThemedStyles((colors, { fonts, radii }) => ({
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
  card: {
    alignItems: "center",
    backgroundColor: colors.control,
    borderRadius: radii.xl,
    flexDirection: "row",
    gap: 8,
    marginHorizontal: 4,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  // A quest that waits for the owner carries the amber tint, as the agreed prototype's hot cards do.
  cardHot: { backgroundColor: colors.warningSoft },
  container: { gap: 10 },
  headingText: {
    color: colors.textMuted,
    fontFamily: fonts.sans,
    fontSize: fontSizes.xs,
    fontWeight: "600",
    letterSpacing: 0.4,
    paddingHorizontal: 8,
    textTransform: "uppercase",
  },
  hint: { color: colors.textDim, fontFamily: fonts.sans, fontSize: fontSizes.xs, paddingHorizontal: 10 },
  list: { gap: 4 },
  meta: {
    color: colors.textMuted,
    fontFamily: fonts.sans,
    fontSize: fontSizes.xs,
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
  readonly hint: string;
  readonly isHot: boolean;
  readonly now: number;
  readonly onOpenRow: (row: RealmActivityRow) => void;
  readonly rows: ReadonlyArray<RealmActivityRow>;
  readonly selectedThreadId: ThreadId | null;
  readonly shouldShowErrandBadge: boolean;
};

function ActivityGroup({
  heading,
  hint,
  isHot,
  now,
  onOpenRow,
  rows,
  selectedThreadId,
  shouldShowErrandBadge,
}: ActivityGroupProps) {
  const styles = useActivityStyles();
  return (
    <View style={styles.section}>
      <Text style={styles.headingText}>{heading}</Text>
      {rows.length === 0 ? (
        <Text style={styles.hint}>{hint}</Text>
      ) : (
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
                  styles.card,
                  ...(isHot ? [styles.cardHot] : []),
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
      )}
    </View>
  );
}

/** Renders the Needs you and Running activity lists for the active Realm, each with a quiet hint while it is empty. */
export function ActivitySection({
  activity,
  now = Date.now(),
  onOpenRow,
  selectedThreadId = null,
}: ActivitySectionProps) {
  const styles = useActivityStyles();
  return (
    <View style={styles.container}>
      <ActivityGroup
        heading="Needs you"
        hint="Nothing waits."
        isHot
        now={now}
        onOpenRow={onOpenRow}
        rows={activity.needsYou}
        selectedThreadId={selectedThreadId}
        shouldShowErrandBadge={false}
      />
      <ActivityGroup
        heading="Running"
        hint="Nothing runs."
        isHot={false}
        now={now}
        onOpenRow={onOpenRow}
        rows={activity.running}
        selectedThreadId={selectedThreadId}
        shouldShowErrandBadge
      />
    </View>
  );
}
