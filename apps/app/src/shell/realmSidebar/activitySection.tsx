import type { RealmActivity, RealmActivityRow, ThreadId } from "@outlore/contracts";
import { Text, View } from "react-native";
import { agoOf } from "../../foundation/formatting";
import { fontSizes, makeThemedStyles, stateLabels } from "../../foundation/theme";
import { StateIndicator } from "../../ui/stateMarks";
import { CountBadge, SidebarEntry } from "./sidebarEntry";
import { SidebarHeading } from "./sidebarHeading";

/** Props for the sidebar's Needs you and Running activity sections. */
export type ActivitySectionProps = {
  readonly activity: RealmActivity;
  readonly now?: number;
  readonly onOpenRow: (row: RealmActivityRow) => void;
  readonly selectedThreadId?: ThreadId | null;
};

const useActivityStyles = makeThemedStyles((colors, { fonts }) => ({
  container: { gap: 10 },
  hint: { color: colors.textDim, fontFamily: fonts.sans, fontSize: fontSizes.xs, paddingHorizontal: 10 },
  list: { gap: 4 },
  section: { gap: 4 },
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
      <SidebarHeading title={heading} />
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
              <SidebarEntry
                isAnnouncedSelected={isSelected}
                isHot={isHot}
                isSelected={isSelected}
                key={`${row.missionId}:${row.threadId}`}
                label={rowLabel}
                mark={<StateIndicator state={row.state} />}
                meta={`${placeLabel} · ${relativeTime}`}
                onPress={() => onOpenRow(row)}
                shape="card"
                title={row.title}
                trailing={
                  shouldShowErrandBadge && row.errandCount > 0 ? (
                    <CountBadge count={row.errandCount} label={errandLabel} tone="quiet" />
                  ) : null
                }
              />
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
