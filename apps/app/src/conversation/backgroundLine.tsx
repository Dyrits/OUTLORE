import type { BackgroundTaskView } from "@outlore/contracts";
import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { makeThemedStyles } from "../foundation/theme";
import { automaticRepliesLabelOf, backgroundSinceLabelOf, backgroundTaskDetailsOf } from "./backgroundRules";

// Read-only `N automatic replies` line above a quest's message box while background commands run (Task 42).

const useLineStyles = makeThemedStyles((colors, { radii }) => ({
  box: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.md,
    borderWidth: 1,
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  code: {
    color: colors.text,
    fontFamily: "monospace",
    fontSize: 12,
  },
  detail: {
    borderTopColor: colors.border,
    borderTopWidth: 1,
    gap: 4,
    marginTop: 4,
    paddingTop: 6,
  },
  header: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
  },
  headerLabel: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: "600",
  },
  list: {
    gap: 6,
  },
  muted: {
    color: colors.textMuted,
    fontSize: 12,
  },
  row: {
    borderColor: colors.border,
    borderRadius: radii.sm,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  rowHeader: {
    alignItems: "center",
    flexDirection: "row",
    gap: 8,
    justifyContent: "space-between",
  },
  rowTitle: {
    color: colors.text,
    flex: 1,
    fontSize: 13,
  },
}));

/** Shows `1 automatic reply` / `<n> automatic replies` above a quest composer, expanding to a read-only task list. */
export function BackgroundLine({ tasks }: { tasks: ReadonlyArray<BackgroundTaskView> }) {
  const styles = useLineStyles();
  const [isOpen, setIsOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  // Running durations move on their own, so the open list redraws each second and stops when it closes.
  useEffect(() => {
    if (!isOpen) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1_000);
    return () => clearInterval(timer);
  }, [isOpen]);

  if (tasks.length === 0) return null;

  return (
    <View style={styles.box}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: isOpen }}
        aria-expanded={isOpen}
        onPress={() => setIsOpen((current) => !current)}
        style={styles.header}
      >
        <Text style={styles.headerLabel}>{automaticRepliesLabelOf(tasks.length)}</Text>
        <Text style={styles.muted}>{isOpen ? "Hide" : "Show"}</Text>
      </Pressable>
      {isOpen && (
        <View style={styles.list}>
          {tasks.map((task) => {
            const isExpanded = selectedId === task.id;
            const details = backgroundTaskDetailsOf(task);
            return (
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: isExpanded }}
                aria-expanded={isExpanded}
                key={task.id}
                onPress={() => setSelectedId((current) => (current === task.id ? null : task.id))}
                style={styles.row}
              >
                <View style={styles.rowHeader}>
                  <Text numberOfLines={1} style={styles.rowTitle}>
                    {task.description || task.id}
                  </Text>
                  <Text style={styles.muted}>{backgroundSinceLabelOf(task.startedAt, now)}</Text>
                </View>
                {isExpanded && (
                  <View style={styles.detail}>
                    {details.command !== null && <Text style={styles.code}>{details.command}</Text>}
                    {details.output !== null && <Text style={styles.code}>{details.output}</Text>}
                    {details.emptyText !== null && <Text style={styles.muted}>{details.emptyText}</Text>}
                  </View>
                )}
              </Pressable>
            );
          })}
        </View>
      )}
    </View>
  );
}
