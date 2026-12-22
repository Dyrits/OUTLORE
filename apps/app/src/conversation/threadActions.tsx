import type { ChatterNotice, DeletionPreview, MissionSummary, ThreadId } from "@outlore/contracts";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import type { ServiceClient } from "../foundation/client";
import { deletionQuestionOf } from "../foundation/labels";
import { useStyles } from "../foundation/styles";
import { makeThemedStyles } from "../foundation/theme";
import { useOwnerAction } from "../foundation/useOwnerAction";
import { sendAnswersSwitchOf } from "./questAnswerRules";

/** One confirmation names the entire subtree the owner is about to delete permanently. */
export function DeleteThreadAction({
  client,
  threadId,
  onDeleted,
}: {
  client: ServiceClient;
  threadId: ThreadId;
  onDeleted: () => void;
}) {
  const styles = useStyles();
  const [preview, setPreview] = useState<DeletionPreview | null>(null);
  const { error, isPending, run } = useOwnerAction();
  const showPreview = () => run(() => client.request({ _tag: "PreviewDeletion", threadId }).then(setPreview));
  const remove = () => {
    if (preview === null) return;
    // What follows the deletion stays in the work: the deleted thread can take this button away before the answer.
    run(() =>
      client.request({ _tag: "DeleteThread", confirmation: preview.confirmation, threadId }).then(onDeleted),
    ).then((outcome) => outcome._tag === "Failed" && setPreview(null));
  };
  return (
    <View>
      {preview === null ? (
        <Pressable disabled={isPending} onPress={showPreview}>
          <Text style={styles.link}>Delete</Text>
        </Pressable>
      ) : (
        <View style={styles.failure}>
          <Text style={styles.body}>{deletionQuestionOf(preview)}</Text>
          <Text style={styles.muted}>
            This permanently erases {preview.isMission ? "the quest" : "this errand and its errands"} and their
            conversations.
          </Text>
          <View style={styles.inlineRow}>
            <Pressable disabled={isPending} onPress={remove}>
              <Text style={styles.link}>Delete permanently</Text>
            </Pressable>
            <Pressable disabled={isPending} onPress={() => setPreview(null)}>
              <Text style={styles.link}>Cancel</Text>
            </Pressable>
          </View>
        </View>
      )}
      {error !== null && <Text style={styles.error}>{error}</Text>}
    </View>
  );
}

/** Each chatter pause offers the owner's two choices in either participant's conversation. */
export function ChatterNotices({
  client,
  isDisabled = false,
  notices,
}: {
  client: ServiceClient;
  /** Disables the two choices while the host link is down (Task 33). */
  isDisabled?: boolean;
  notices: ReadonlyArray<ChatterNotice>;
}) {
  const styles = useStyles();
  const { error, isPending, run } = useOwnerAction();
  const decide = (id: string, choice: "Continue" | "Stop") =>
    run(() => client.request({ _tag: "ResolveChatter", choice, id }));
  // With nothing to show it draws nothing, so an empty box does not add a gap between the header and the tabs.
  if (notices.length === 0 && error === null) return null;
  return (
    <View>
      {notices.map((notice) => (
        <View key={notice.id} style={styles.failure}>
          <Text style={styles.body}>
            {notice.firstTitle} and {notice.secondTitle} exchanged {notice.count} messages without you
          </Text>
          <View style={styles.inlineRow}>
            <Pressable disabled={isDisabled || isPending} onPress={() => decide(notice.id, "Continue")}>
              <Text style={styles.link}>Let them continue</Text>
            </Pressable>
            <Pressable disabled={isDisabled || isPending} onPress={() => decide(notice.id, "Stop")}>
              <Text style={styles.link}>Stop both</Text>
            </Pressable>
          </View>
        </View>
      ))}
      {error !== null && <Text style={styles.error}>{error}</Text>}
    </View>
  );
}

/** Quest menu button holding the per-quest "Send answers to the Outpost" switch (Task 31, ADR 0033). */
export function QuestAnswersMenuButton({ client, mission }: { client: ServiceClient; mission: MissionSummary }) {
  const styles = useStyles();
  const local = useLocalStyles();
  const [isOpen, setIsOpen] = useState(false);
  const { error, isPending, run } = useOwnerAction();
  const toggle = sendAnswersSwitchOf(mission);
  if (!toggle.isVisible) return null;
  const flip = () =>
    run(() =>
      client
        .request({ _tag: "SetQuestAnswers", isOn: !toggle.isOn, missionId: mission.id })
        .then(() => setIsOpen(false)),
    );
  return (
    <View style={local.menuAnchor}>
      <Pressable
        accessibilityLabel="Quest options"
        accessibilityRole="button"
        accessibilityState={{ expanded: isOpen }}
        onPress={() => setIsOpen((wasOpen) => !wasOpen)}
        style={local.menuTrigger}
      >
        <Text style={styles.muted}>⋯</Text>
      </Pressable>
      {isOpen && (
        <View style={local.menu}>
          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{ checked: toggle.isOn }}
            disabled={isPending}
            onPress={flip}
            style={local.menuItem}
          >
            <Text style={styles.body}>{toggle.isOn ? `✓ ${toggle.label}` : toggle.label}</Text>
          </Pressable>
          {error !== null && <Text style={styles.error}>{error}</Text>}
        </View>
      )}
    </View>
  );
}

const useLocalStyles = makeThemedStyles((colors, { radii }) => ({
  menu: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.md,
    borderWidth: 1,
    minWidth: 220,
    padding: 6,
    position: "absolute",
    right: 0,
    top: 30,
    zIndex: 40,
  },
  menuAnchor: { position: "relative" },
  menuItem: { borderRadius: radii.md, paddingHorizontal: 10, paddingVertical: 8 },
  menuTrigger: { alignItems: "center", justifyContent: "center", minHeight: 28, minWidth: 28 },
}));
