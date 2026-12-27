import type { MissionDetail, MissionId, ThreadId } from "@outlore/contracts";
import { Text, View } from "react-native";
import type { ServiceClient } from "../foundation/client";
import { threadSpendingTextOf } from "../foundation/labels";
import { useStyles } from "../foundation/styles";
import { fontSizes, makeThemedStyles } from "../foundation/theme";
import { useOwnerAction } from "../foundation/useOwnerAction";
import { useServiceQuery } from "../foundation/useServiceQuery";
import { useSkills } from "../foundation/useSkills";
import { Group, Row } from "../quests/panelRows";
import { QuestSidebar } from "../quests/questPanel";
import { folderValueOf, loreValueOf } from "../quests/questPanelRules";
import { Button } from "../ui/button";
import { ContextCard } from "./contextCard";
import { ThreadCompanions } from "./threadCompanions";

/** Brings an archived errand back and shows any refusal in its details panel. */
export function RestoreErrand({ client, threadId }: { client: ServiceClient; threadId: ThreadId }) {
  const local = useLocalStyles();
  const { error, run } = useOwnerAction();
  return (
    <View style={local.restore}>
      <Button label="Restore errand" onPress={() => run(() => client.request({ _tag: "RestoreThread", threadId }))} />
      {error !== null && <Text style={local.error}>{error}</Text>}
    </View>
  );
}

/**
 * The quest's side panel as its conversation shows it (thread-panel): the quest, then what the selected thread runs
 * with, how full its context window is and what fills it, its outpost, lore, skills, and what it spent.
 */
export function ThreadPanel({
  client,
  detail,
  onOpenBudget,
  onOpenJournal,
  onOpenLore,
  onOpenMission,
  onOpenQuest,
}: {
  client: ServiceClient;
  detail: MissionDetail;
  onOpenBudget: () => void;
  onOpenJournal: () => void;
  onOpenLore: () => void;
  /** Opens another quest, such as the origin quest of a Ritual. */
  onOpenMission: (missionId: MissionId) => void;
  /** Opens the quest's own thread, from an errand's panel. */
  onOpenQuest: () => void;
}) {
  const styles = useStyles();
  const { thread } = detail;
  const { data: panel, error: panelError } = useServiceQuery(client, { _tag: "ReadThreadPanel", threadId: thread.id });
  const skills = useSkills(client, thread.workspace?.path ?? null);
  const knows = (
    <>
      <Row icon="folder" label="Folder" value={folderValueOf(thread.workspace)} />
      <Row icon="library" label="Lore" onPress={onOpenLore} value={loreValueOf(detail.loreGauge)} />
    </>
  );
  const skillList =
    skills.length === 0 ? (
      <Text style={styles.muted}>No skills found.</Text>
    ) : (
      <Group label="Available skills">
        {skills.map((skill) => (
          <Row key={skill.name} label={`/${skill.name}`} />
        ))}
      </Group>
    );
  const toolCount =
    panel === null
      ? (panelError ?? "Reading…")
      : `${panel.outloreTools.length + panel.connectorTools.filter((tool) => tool.isOn).length} on`;
  const toolList =
    panel === null ? (
      <Text style={panelError === null ? styles.muted : styles.error}>{toolCount}</Text>
    ) : (
      <>
        <Group label="Outlore">
          {panel.outloreTools.map((tool) => (
            <Row key={tool} label={tool} />
          ))}
        </Group>
        {panel.connectorTools.length > 0 && (
          <Group label="Connector tools">
            {panel.connectorTools.map((tool) => (
              <Row
                key={`${tool.connectorId}/${tool.name}`}
                label={tool.name}
                value={`${tool.connectorName} · ${tool.isOn ? "On" : "Off"}`}
              />
            ))}
          </Group>
        )}
        <Text style={styles.muted}>Connector tools reflect the last server listing and current choices.</Text>
      </>
    );
  const spends = panel !== null && <Row icon="coins" label="This thread" value={threadSpendingTextOf(panel)} />;
  return (
    <QuestSidebar
      client={client}
      mission={detail.mission}
      onOpenBudget={onOpenBudget}
      onOpenJournal={onOpenJournal}
      onOpenMission={onOpenMission}
      thread={{
        companions: <ThreadCompanions panel={panel} thread={thread} />,
        context: <ContextCard panel={panel} />,
        knows,
        sideQuest:
          thread.depth === 0
            ? null
            : {
                onOpenQuest,
                restore:
                  detail.threads.find((each) => each.id === thread.id)?.isArchived === true ? (
                    <RestoreErrand client={client} threadId={thread.id} />
                  ) : null,
                title: thread.title,
              },
        skillsAndTools: {
          content: (
            <>
              {toolList}
              {skillList}
            </>
          ),
          value: toolCount,
        },
        spends,
      }}
    />
  );
}

const useLocalStyles = makeThemedStyles((colors, { fonts }) => ({
  error: { color: colors.dangerText, fontFamily: fonts.sans, fontSize: fontSizes.sm },
  restore: { alignItems: "flex-start", gap: 6 },
}));
