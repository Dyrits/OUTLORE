import type { MissionId, OutpostArchivePreview, WorkspaceId } from "@outlore/contracts";
import { useContext, useEffect, useRef, useState } from "react";
import { Text, View } from "react-native";
import { ArchiveNavigation } from "../foundation/archiveNavigation";
import { messageOf, type ServiceClient } from "../foundation/client";
import { useStyles } from "../foundation/styles";
import { ArchiveButton } from "../ui/archiveButton";
import { Button } from "../ui/button";
import { OutpostDialog } from "../ui/outpostDialog";
import { archiveLabelOf, retainedArchiveChoicesOf } from "./outpostArchive";
import { QuestChecklist } from "./outpostArchiveChoices";

/** Both outpost archive entry points use the same counted confirmation and server-checked snapshot. */
export function OutpostArchiveAction({
  client,
  isIcon = false,
  isShown = true,
  onDismiss,
  workspaceId,
}: {
  client: ServiceClient;
  isIcon?: boolean;
  /** Whether the Outpost is the one on show, so that archiving it leaves it. */
  isShown?: boolean;
  /** Draws the confirmation alone, opened at once, as for a menu's action; told when it closes. */
  onDismiss?: () => void;
  workspaceId: WorkspaceId;
}) {
  const styles = useStyles();
  const navigation = useContext(ArchiveNavigation);
  const [preview, setPreview] = useState<OutpostArchivePreview | null>(null);
  const [isBusy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // The quests the owner chose to carry to the Borderlands; everything else is archived with the outpost.
  const [moved, setMoved] = useState<ReadonlySet<MissionId>>(new Set());
  const toggle = (id: MissionId) =>
    setMoved((current) => {
      const next = new Set(current);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  const show = (next: OutpostArchivePreview | null) => {
    setPreview(next);
    // A choice only stands for a quest the refreshed preview still offers, and is not at work now.
    setMoved((current) => retainedArchiveChoicesOf(current, next?.quests ?? []));
  };
  const load = async () => {
    if (isBusy) return;
    setBusy(true);
    try {
      show(await client.request({ _tag: "PreviewOutpostArchive", workspaceId }));
      setError(null);
    } catch (reason) {
      setError(messageOf(reason));
    } finally {
      setBusy(false);
    }
  };
  const isAsked = onDismiss !== undefined;
  const loadNow = useRef(load);
  loadNow.current = load;
  useEffect(() => {
    if (isAsked) void loadNow.current();
  }, [isAsked]);
  const close = () => {
    show(null);
    onDismiss?.();
  };
  const confirm = async () => {
    if (preview === null || isBusy) return;
    setBusy(true);
    try {
      await client.request({
        _tag: "ArchiveOutpost",
        movedQuestIds: [...moved],
        snapshot: preview.snapshot,
        workspaceId,
      });
      close();
      if (isShown) navigation.outpost();
    } catch (reason) {
      setError(messageOf(reason));
      try {
        show(await client.request({ _tag: "PreviewOutpostArchive", workspaceId }));
      } catch (refresh) {
        setError(messageOf(refresh));
        show(null);
      }
    } finally {
      setBusy(false);
    }
  };
  return (
    <View>
      {isAsked ? null : isIcon ? (
        <ArchiveButton
          isDisabled={isBusy}
          label="Archive outpost"
          onPress={() => {
            void load();
          }}
        />
      ) : (
        <Button
          isDisabled={isBusy}
          label="Archive outpost…"
          onPress={() => {
            void load();
          }}
        />
      )}
      {isAsked && preview === null && error !== null && (
        <OutpostDialog onCancel={close} title="Archive outpost">
          <Text accessibilityRole="alert" style={styles.error}>
            {error}
          </Text>
        </OutpostDialog>
      )}
      {!isAsked && preview === null && error !== null && (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      )}
      {preview !== null && (
        <OutpostDialog isBusy={isBusy} onCancel={close} title={`Archive "${preview.outpost.name}"?`}>
          <Text style={styles.body}>
            This outpost leaves the active lists. Its lore, conversations, journals, and folder association are kept,
            and no workspace files are deleted. You can restore it from the Archive.
          </Text>
          {preview.quests.length > 0 && (
            <>
              <Text style={styles.body}>
                {preview.quests.length - moved.size} of its {preview.quests.length} quests will be archived with it.
                Check a quest to take it out of the outpost instead (it will be in no outpost). It keeps its
                conversation, journal, and its own lore, but can no longer see this outpost's lore, and restoring the
                outpost does not bring it back.
              </Text>
              <QuestChecklist isBusy={isBusy} moved={moved} onToggle={toggle} quests={preview.quests} />
            </>
          )}
          {preview.rituals.length > 0 && (
            <Text style={styles.body}>
              {preview.rituals.length === 1
                ? `The Ritual "${preview.rituals[0]?.title}" will be switched off.`
                : `${preview.rituals.length} Rituals (${preview.rituals.map((ritual) => `"${ritual.title}"`).join(", ")}) will be switched off.`}{" "}
              They stay in place beside this outpost's things, with their instructions and history, marked Outpost
              archived, and stay off after the outpost is restored until you switch them on.
            </Text>
          )}
          {preview.workingCount > 0 && (
            <Text style={styles.body}>{preview.workingCount} threads are still running. They will be stopped.</Text>
          )}
          {error !== null && (
            <Text accessibilityRole="alert" style={styles.error}>
              {error}
            </Text>
          )}
          <View style={styles.inlineRow}>
            <Button isDisabled={isBusy} label="Cancel" onPress={close} />
            <Button
              isDisabled={isBusy}
              isPrimary
              label={archiveLabelOf(preview.workingCount, moved.size)}
              onPress={() => {
                void confirm();
              }}
            />
          </View>
        </OutpostDialog>
      )}
    </View>
  );
}
