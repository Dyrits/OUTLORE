import type {
  MissionId,
  MissionState,
  MissionSummary,
  ThreadId,
  ThreadState,
  ThreadSummary,
  WorkspaceChoice,
} from "@outlore/contracts";
import { useState } from "react";
import { Text, View } from "react-native";
import type { ServiceClient } from "../foundation/client";
import { Emblem } from "../foundation/emblems";
import { harnessLabels, modelLabelOf } from "../foundation/formatting";
import { useStyles } from "../foundation/styles";
import { fontSizes, makeThemedStyles, stateLabels, useTheme } from "../foundation/theme";
import { useEnding } from "../foundation/useEnding";
import { useServiceQuery } from "../foundation/useServiceQuery";
import { EndingConfirmation } from "../quests/missionActions";
import { DeleteRitualButton, outpostArchivedNotice } from "../rituals/ritualCard";
import { nextRunLabelOf, scheduleLabelOf } from "../rituals/ritualLabels";
import { isOutpostArchivedOf } from "../rituals/ritualRow";
import { DeleteIcon } from "../ui/archiveButton";
import { type ListAction, ListRow } from "../ui/listRow";
import { indentOf } from "../ui/listRowRules";
import { ArchiveIcon } from "../ui/questIcons";
import { agoOf } from "./questRecency";
import { questListRowsOf } from "./questTree";

/** The shared compact quest and errand row, indented beneath its parent. */
function QuestLine({
  depth,
  harness,
  isArchived = false,
  isOpen,
  lastActivityAt,
  model,
  now,
  onArchive,
  onOpen,
  onToggle,
  state,
  title,
}: {
  depth: number;
  harness: MissionSummary["harness"];
  /** Whether the quest is archived, which the line says in place of an archive button. */
  isArchived?: boolean;
  isOpen: boolean;
  lastActivityAt: number;
  model: MissionSummary["model"];
  now: number;
  /** The quest's archive (or delete) button at the row's end; null on an errand's row. */
  onArchive: (Omit<ListAction, "children"> & { isEmpty: boolean }) | null;
  onOpen: () => void;
  onToggle: (() => void) | null;
  state: ThreadState | MissionState;
  title: string;
}) {
  const { colors, stateTones } = useTheme();
  const local = useLocalStyles();
  const tone = stateTones[state];
  return (
    <ListRow
      action={
        onArchive === null || isArchived
          ? null
          : {
              ...onArchive,
              children: onArchive.isEmpty ? (
                <DeleteIcon color={colors.textMuted} />
              ) : (
                <ArchiveIcon color={colors.textMuted} />
              ),
            }
      }
      depth={depth}
      fold={{ isOpen, onToggle }}
      label={title}
      onPress={onOpen}
    >
      <View accessibilityLabel={stateLabels[state]} style={[local.dot, { backgroundColor: tone.color }]} />
      <Text numberOfLines={1} style={local.title}>
        {title}
      </Text>
      <Text numberOfLines={1} style={local.meta}>
        {isArchived && "Archived · "}
        {harnessLabels[harness]} · {modelLabelOf(model)} · {agoOf(lastActivityAt, now)}
      </Text>
    </ListRow>
  );
}

/** A Ritual's line on a list of an outpost's things (CHG-0616), with its runs beneath it as errands. */
// It shows the moon and its schedule, a dot while a run is underway, dimmed while off. Its only mark is Delete, whose
// one confirmation names what is lost; a Ritual archives nothing. Exported for its test, which draws it with runs read.
export function RitualLine({
  client,
  collapsed,
  isOutpostArchived,
  mission,
  now,
  onOpen,
  onOpenThread,
  onToggle,
  shouldShowAgentThreads,
  threads,
}: {
  client: ServiceClient;
  collapsed: ReadonlySet<string>;
  isOutpostArchived: boolean;
  mission: MissionSummary;
  now: number;
  onOpen: (missionId: MissionId) => void;
  onOpenThread: (missionId: MissionId, threadId: ThreadId) => void;
  onToggle: (id: string) => void;
  shouldShowAgentThreads: boolean;
  /** The Ritual's read tree, null until it loads; the runs show beneath the Ritual once it has. */
  threads: ReadonlyArray<ThreadSummary> | null;
}) {
  const { colors } = useTheme();
  const styles = useStyles();
  const local = useLocalStyles();
  const ritual = mission.ritual;
  const [error, setError] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  if (ritual === null) return null;
  return (
    <>
      <ListRow
        action={{
          children: <DeleteIcon color={colors.textMuted} />,
          label: `Delete ${mission.title}`,
          onPress: () => setIsDeleting(true),
        }}
        label={mission.title}
        onPress={() => onOpen(mission.id)}
      >
        <View style={local.ritualMoon}>
          <Emblem name="moon" size={14} tint={colors.highlight} />
        </View>
        <View style={styles.flex}>
          <View style={local.ritualTitleRow}>
            <Text numberOfLines={1} style={local.ritualTitle}>
              {mission.title}
            </Text>
            {ritual.lastRunState === "Underway" && <View style={local.ritualUnderway} />}
          </View>
          <Text numberOfLines={1} style={[local.meta, !ritual.isOn && local.ritualOff]}>
            {scheduleLabelOf(ritual.schedule)} · {nextRunLabelOf(ritual.isOn ? ritual.nextRunAt : null, now)} ·{" "}
            {agoOf(mission.lastActivityAt, now)}
          </Text>
        </View>
      </ListRow>
      {isDeleting && (
        <View style={{ paddingLeft: indentOf(1) }}>
          <DeleteRitualButton client={client} onError={setError} ritualId={ritual.id} title={mission.title} />
        </View>
      )}
      {isOutpostArchived && <Text style={[local.meta, { paddingLeft: indentOf(1) }]}>{outpostArchivedNotice}</Text>}
      {questListRowsOf(mission, threads, collapsed, shouldShowAgentThreads)
        // The Ritual's own row is drawn above; only its runs' errand rows follow beneath it.
        .flatMap(({ depth, hasChildren, id, thread }) =>
          thread === null
            ? []
            : [
                <QuestLine
                  depth={depth}
                  harness={thread.harness}
                  isOpen={!collapsed.has(id)}
                  key={id}
                  lastActivityAt={thread.lastActivityAt}
                  model={thread.model}
                  now={now}
                  onArchive={null}
                  onOpen={() => onOpenThread(mission.id, thread.id)}
                  onToggle={hasChildren ? () => onToggle(id) : null}
                  state={thread.state}
                  title={thread.title}
                />,
              ],
        )}
      {error !== null && <Text style={local.error}>{error}</Text>}
    </>
  );
}

/** A quest's tree read at the shared service seam and drawn with the same rows in the History tab. */
export function QuestTreeLines({
  client,
  collapsed,
  isArchived = false,
  mission,
  now,
  onOpen,
  onOpenThread,
  onToggle,
  outposts = [],
  shouldShowAgentThreads,
}: {
  client: ServiceClient;
  collapsed: ReadonlySet<string>;
  /** Whether the quest is archived: its lines say so and offer no archive button. */
  isArchived?: boolean;
  mission: MissionSummary;
  now: number;
  onOpen: (missionId: MissionId) => void;
  onOpenThread: (missionId: MissionId, threadId: ThreadId) => void;
  onToggle: (id: string) => void;
  /** The active outposts, from which a missing one means a Ritual's outpost is archived. */
  outposts?: ReadonlyArray<WorkspaceChoice>;
  shouldShowAgentThreads: boolean;
}) {
  const local = useLocalStyles();
  const ritual = mission.ritual;
  const { data, error } = useServiceQuery(client, { _tag: "ReadThreadTree", missionId: mission.id });
  // An archive from the list leaves the open view alone, as from the sidebar.
  const ending = useEnding(client, mission, false);
  if (ritual !== null)
    return (
      <RitualLine
        client={client}
        collapsed={collapsed}
        isOutpostArchived={isOutpostArchivedOf(mission, outposts)}
        mission={mission}
        now={now}
        onOpen={onOpen}
        onOpenThread={onOpenThread}
        onToggle={onToggle}
        shouldShowAgentThreads={shouldShowAgentThreads}
        threads={mission.threadCount > 1 ? data : null}
      />
    );
  const threads: ReadonlyArray<ThreadSummary> | null = mission.threadCount > 1 ? data : null;
  return (
    <>
      {questListRowsOf(mission, threads, collapsed, shouldShowAgentThreads).map((row) => (
        <QuestLine
          depth={row.depth}
          harness={row.thread?.harness ?? mission.harness}
          isArchived={isArchived}
          isOpen={!collapsed.has(row.id)}
          key={row.id}
          lastActivityAt={row.thread?.lastActivityAt ?? mission.lastActivityAt}
          model={row.thread?.model ?? mission.model}
          now={now}
          onArchive={
            row.thread === null
              ? {
                  isDisabled: ending.isBusy,
                  isEmpty: mission.isEmpty,
                  label: `${mission.isEmpty ? "Delete" : "Archive"} ${mission.title}`,
                  onPress: () => ending.start("Archived"),
                }
              : null
          }
          onOpen={() => (row.thread === null ? onOpen(mission.id) : onOpenThread(mission.id, row.thread.id))}
          onToggle={row.hasChildren ? () => onToggle(row.id) : null}
          state={row.thread?.state ?? mission.state}
          title={row.thread?.title ?? mission.title}
        />
      ))}
      {(ending.pending !== null || ending.error !== null) && <EndingConfirmation ending={ending} />}
      {ending.error !== null && <Text style={local.error}>{ending.error}</Text>}
      {error !== null && <Text style={local.error}>{error}</Text>}
    </>
  );
}

const useLocalStyles = makeThemedStyles((colors, { fonts, radii }) => ({
  dot: { borderRadius: radii.pill, height: 8, width: 8 },
  error: { color: colors.dangerText },
  meta: { color: colors.textMuted, flexShrink: 1, fontFamily: fonts.sans, fontSize: fontSizes.sm },
  // A Ritual's line: the moon in the quest's state-dot place, its dot while a run is underway, dimmed while off.
  ritualMoon: { alignItems: "center", height: 20, justifyContent: "center", width: 20 },
  ritualOff: { opacity: 0.75 },
  ritualTitle: { color: colors.text, fontFamily: fonts.sans, fontSize: fontSizes.base, fontWeight: "600" },
  ritualTitleRow: { alignItems: "center", flexDirection: "row", gap: 6 },
  ritualUnderway: { backgroundColor: colors.underwayText, borderRadius: radii.pill, height: 6, width: 6 },
  title: { color: colors.text, flex: 1, fontFamily: fonts.sans, fontSize: fontSizes.base },
}));
