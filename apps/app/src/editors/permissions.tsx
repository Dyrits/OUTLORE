import type { MissionId, StandingPermission } from "@outlore/contracts";
import { useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import type { ServiceClient } from "../foundation/client";
import { allMissions } from "../foundation/queries";
import { useStyles } from "../foundation/styles";
import { useOwnerAction } from "../foundation/useOwnerAction";
import { useServiceQuery } from "../foundation/useServiceQuery";
import { Choice } from "../ui/pickers";
import { questionOriginOf } from "../ui/questionOrigin";
import { QuestionLine } from "../ui/questions";

/** Whether a standing permission was widened to every mission and workspace. */
const isEverywhere = (permission: StandingPermission) =>
  permission.workspaceId === null && permission.missionId === null;

/** Where a standing permission applies: its workspace, its mission, or everywhere. */
const scopeOf = (permission: StandingPermission) =>
  isEverywhere(permission)
    ? "Everywhere"
    : permission.workspaceId !== null
      ? `In outpost ${permission.workspaceName}`
      : `In ${permission.missionTitle}`;

/**
 * The standing permissions and the history of answers, opened from the Permissions card of the Companions page or of the
 * Workshop's Companions section, where the default permission mode is chosen.
 */
export function PermissionsScreen({
  backLabel = "Workshop",
  client,
  onBack,
}: {
  /** The place Back returns to. */
  backLabel?: string;
  client: ServiceClient;
  onBack: () => void;
}) {
  const styles = useStyles();
  const [missionFilter, setMissionFilter] = useState<MissionId | null>(null);
  const { data: view, error } = useServiceQuery(client, { _tag: "ReadPermissions", missionId: missionFilter });
  const { data: list } = useServiceQuery(client, allMissions);
  const missions = list?.missions ?? null;
  const { error: actionError, run } = useOwnerAction();
  const missionTitle = (id: MissionId | null) =>
    id === null ? "All quests" : (missions?.find((mission) => mission.id === id)?.title ?? "Quest");
  return (
    <ScrollView contentContainerStyle={styles.screen}>
      <View style={styles.header}>
        <Pressable onPress={onBack}>
          <Text style={styles.link}>← {backLabel}</Text>
        </Pressable>
        <Text style={styles.heading}>Permissions</Text>
      </View>
      {error !== null && <Text style={styles.error}>{error}</Text>}
      {actionError !== null && <Text style={styles.error}>{actionError}</Text>}
      {view && (
        <>
          <View style={styles.section}>
            <Text style={styles.label}>Standing permissions</Text>
            {view.permissions.length === 0 && <Text style={styles.muted}>None yet. Always allow adds one.</Text>}
            {view.permissions.map((permission) => (
              <View key={permission.id} style={styles.row}>
                <View style={styles.flex}>
                  <Text style={styles.body}>{permission.sentence}</Text>
                  <Text style={styles.muted}>
                    {permission.pattern} · {scopeOf(permission)}
                  </Text>
                </View>
                {!isEverywhere(permission) && (
                  <Pressable
                    onPress={() => run(() => client.request({ _tag: "WidenPermission", permissionId: permission.id }))}
                  >
                    <Text style={styles.link}>Allow everywhere</Text>
                  </Pressable>
                )}
                <Pressable
                  onPress={() => run(() => client.request({ _tag: "RemovePermission", permissionId: permission.id }))}
                >
                  <Text style={styles.error}>Remove</Text>
                </Pressable>
              </View>
            ))}
          </View>
          <View style={styles.section}>
            <Text style={styles.label}>History</Text>
            <Choice
              label={missionTitle}
              onChange={setMissionFilter}
              options={[null, ...(missions ?? []).map((mission) => mission.id)]}
              value={missionFilter}
            />
            {view.history.length === 0 && <Text style={styles.muted}>No answers yet.</Text>}
            {view.history.map((question) => (
              <View key={question.id}>
                {questionOriginOf(question).map((line) => (
                  <Text key={line.key} numberOfLines={1} style={styles.muted}>
                    {line.title}
                  </Text>
                ))}
                <Text style={styles.body}>{question.summary}</Text>
                <QuestionLine question={question} />
              </View>
            ))}
          </View>
        </>
      )}
    </ScrollView>
  );
}
