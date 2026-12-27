import type { MissionDetail, MissionId } from "@outlore/contracts";
import { type ReactNode, useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { ConnectorChoicePanel } from "../connectors";
import { BudgetMeters } from "../editors/budgets";
import type { ServiceClient } from "../foundation/client";
import { usageDetail } from "../foundation/formatting";
import { consumptionDetailsOf, usedTextOf } from "../foundation/labels";
import { useStyles } from "../foundation/styles";
import { fontSizes, makeThemedStyles } from "../foundation/theme";
import { useServiceQuery } from "../foundation/useServiceQuery";
import { useRitualFormNavigation } from "../rituals/ritualFormNavigation";
import { RitualControls } from "../rituals/rituals";
import { Button } from "../ui/button";
import { BriefingCard } from "./briefingCard";
import { MissionEndingActions, MissionTitle } from "./missionActions";
import { Group, Row } from "./panelRows";
import { usePanelStyles } from "./panelStyles";
import { QuestOutpost } from "./questOutpost";
import { budgetValueOf, connectorsValueOf, journalValueOf } from "./questPanelRules";

/** What the panel adds for the thread open in the conversation. */
export type ThreadSections = {
  /** What the thread runs on. */
  companions: ReactNode;
  /** How full the thread's context window is, and with what. */
  context: ReactNode;
  /** The thread's folder and lore, as rows of what it knows. */
  knows: ReactNode;
  skillsAndTools: { content: ReactNode; value: string };
  /** Given for an errand: it names the quest it belongs to and ends on its own. */
  sideQuest: { onOpenQuest: () => void; restore: ReactNode; title: string } | null;
  spends: ReactNode;
};

/**
 * The quest's side panel: its briefing, what it knows, how full the thread's context is, what the thread runs on and
 * what it spent. The pane's header names a plain quest, so only an errand and a Ritual are named here too.
 */
export function QuestSidebar({
  client,
  mission,
  onOpenBudget,
  onOpenJournal,
  onOpenMission,
  thread,
}: {
  client: ServiceClient;
  mission: MissionDetail["mission"];
  /** Opens another quest: the origin quest of a Ritual, or the Ritual made from this quest. */
  onOpenMission: (missionId: MissionId) => void;
  onOpenBudget: () => void;
  onOpenJournal: () => void;
  thread: ThreadSections;
}) {
  const styles = useStyles();
  const frame = usePanelStyles();
  const local = useLocalStyles();
  const [section, setSection] = useState<"Skills and tools" | "Connectors" | null>(null);
  const { open: openRitualForm } = useRitualFormNavigation();
  const journal = useServiceQuery(client, { _tag: "ReadJournal", missionId: mission.id });
  const connectors = useServiceQuery(client, {
    _tag: "ReadConnectorChoices",
    level: { _tag: "Quest", missionId: mission.id },
  });
  const { sideQuest } = thread;
  const isNamed = sideQuest !== null || mission.ritual !== null;
  const canSchedule = mission.ritual === null && sideQuest === null && mission.state !== "Archived";
  const connectorsValue = connectorsValueOf(connectors.data);
  const journalValue = journalValueOf(journal.data);
  return (
    <View style={frame.panel}>
      <ScrollView contentContainerStyle={frame.content} style={[styles.flex, section !== null && local.hidden]}>
        {isNamed && (
          <View style={frame.hero}>
            <Text style={frame.kicker}>{sideQuest === null ? "Ritual" : "Errand"}</Text>
            <View style={frame.heroRow}>
              {sideQuest === null ? (
                <MissionTitle client={client} key={mission.title} mission={mission} textStyle={frame.heroName} />
              ) : (
                <Text style={[frame.heroName, styles.flex]}>{sideQuest.title}</Text>
              )}
            </View>
          </View>
        )}
        {mission.ritual !== null && (
          <RitualControls client={client} missionId={mission.id} onOpenMission={onOpenMission} />
        )}
        <BriefingCard error={journal.error} journal={journal.data} onOpen={onOpenJournal} />
        <Group label="What it knows">
          {sideQuest !== null && (
            <Row icon="state" label="Quest" onPress={sideQuest.onOpenQuest} value={mission.title} />
          )}
          <Row
            icon="book"
            label="Journal"
            onPress={onOpenJournal}
            {...(journalValue === undefined ? {} : { value: journalValue })}
          />
          {sideQuest === null && mission.ritual === null ? (
            <QuestOutpost
              client={client}
              mission={mission}
              renderRow={(onPress) => (
                <Row icon="state" label="Outpost" onPress={onPress} value={mission.workspaceName ?? "None"} />
              )}
            />
          ) : (
            // An errand and a Ritual stay where their quest is: the outpost is named, with nothing to press.
            <Row icon="state" label="Outpost" value={mission.workspaceName ?? "None"} />
          )}
          {thread.knows}
          <Row
            icon="puzzle"
            label="Skills and tools"
            onPress={() => setSection("Skills and tools")}
            value={thread.skillsAndTools.value}
          />
          <Row
            icon="puzzle"
            label="Connectors"
            onPress={() => setSection("Connectors")}
            {...(connectorsValue === undefined ? {} : { value: connectorsValue })}
          />
        </Group>
        {thread.context}
        <Group label="Companions">{thread.companions}</Group>
        <Group label="Spending">
          {thread.spends}
          <Row icon="wallet" label="Quest budget" onPress={onOpenBudget} value={budgetValueOf(mission.budget)} />
          <Row icon="chart" label="Quest usage" value={usedTextOf(mission.consumption)} />
        </Group>
        <View style={local.spends}>
          <BudgetMeters onPress={onOpenBudget} use={mission.budget} />
          <Text style={styles.muted}>{usageDetail(mission.usage)}</Text>
          {consumptionDetailsOf(mission.consumption) !== "" && (
            <Text style={styles.muted}>{consumptionDetailsOf(mission.consumption)}</Text>
          )}
        </View>
        {/* An ordinary quest schedules its work for a Ritual: the form takes the quest's outpost and keeps a link (CHG-0616);
            it opens as the conversation area's own screen (CHG-0643), covered quests staying beneath it. */}
        {canSchedule && (
          <View style={local.action}>
            <Button
              isPrimary={false}
              label="Schedule as a Ritual"
              onPress={() =>
                openRitualForm({
                  kind: "create",
                  originMissionId: mission.id,
                  // The origin quest names the outpost the Ritual lives in, so the form is given none of its own.
                  outpostId: null,
                  outpostPath: null,
                })
              }
            />
          </View>
        )}
        {/* Archive and completion live in the header, while restore or reopen appears here for archived work. */}
        {sideQuest !== null
          ? sideQuest.restore
          : mission.ritual === null &&
            mission.state === "Archived" && <MissionEndingActions client={client} isButtons={true} mission={mission} />}
      </ScrollView>
      {section !== null && (
        <View style={styles.flex}>
          <View style={local.sectionHeader}>
            <Text accessibilityRole="header" style={local.sectionTitle}>
              {section}
            </Text>
            <Button isPrimary={false} label="Back" onPress={() => setSection(null)} />
          </View>
          <ScrollView contentContainerStyle={frame.content} key={section} style={styles.flex}>
            {section === "Skills and tools" && thread.skillsAndTools.content}
            {section === "Connectors" && (
              <>
                {sideQuest !== null && (
                  <Text style={styles.muted}>These choices apply to the whole quest, including its errands.</Text>
                )}
                <ConnectorChoicePanel
                  client={client}
                  hasHeading={false}
                  level={{ _tag: "Quest", missionId: mission.id }}
                />
              </>
            )}
          </ScrollView>
        </View>
      )}
    </View>
  );
}

const useLocalStyles = makeThemedStyles((colors, { fonts }) => ({
  action: { alignItems: "flex-start" },
  hidden: { display: "none" },
  sectionHeader: {
    alignItems: "center",
    borderBottomColor: colors.border,
    borderBottomWidth: 1,
    flexDirection: "row",
    gap: 8,
    justifyContent: "space-between",
    padding: 12,
  },
  sectionTitle: { color: colors.text, fontFamily: fonts.sans, fontSize: fontSizes.md, fontWeight: "700" },
  spends: { gap: 10 },
}));
