import type { MissionId, MissionSummary, OutpostArchivePreview } from "@outlore/contracts";
import { useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { BudgetMeters } from "../editors/budgets";
import type { ServiceClient } from "../foundation/client";
import { agoOf } from "../foundation/formatting";
import { costTextOf, tokenCountOf, totalTokensOf } from "../foundation/labels";
import { useStyles } from "../foundation/styles";
import { useServiceQuery } from "../foundation/useServiceQuery";
import { matchingArchivedOutpostsOf } from "../outposts/outpostArchive";
import { OutpostRecoveryModal } from "../outposts/outpostRecoveryModal";
import { ReopenQuestAction } from "../quests/missionActions";
import { ArchivedRealms } from "../realmManagement";
import { isInRealm, useRealms } from "../realms";
import { Button } from "../ui/button";
import { CardRows } from "../ui/cardRows";
import { isHovered } from "../ui/pointer";
import { StateMark } from "../ui/stateMarks";
import { useArchiveStyles } from "./archiveStyles";

/** What a quest's row says under its title: where it is and what it used. */
const questLineOf = (mission: MissionSummary) => {
  const cost = costTextOf(mission.consumption);
  return [
    mission.workspaceName ?? "Borderlands",
    ...(cost === null ? [] : [cost]),
    `${tokenCountOf(totalTokensOf(mission.consumption))} tokens`,
  ].join(" · ");
};

/** The Archive's put-away work that the search matches: the Realm's Outposts and quests, then the archived Realms. */
export function ArchivedWork({
  client,
  onOpen,
  search,
}: {
  client: ServiceClient;
  onOpen: (id: MissionId) => void;
  search: string;
}) {
  const styles = useStyles();
  const local = useArchiveStyles();
  const { activeRealmId } = useRealms();
  const request = { _tag: "ListMissions", isArchived: true, search, state: null, workspaceId: null } as const;
  const { data: archived, error, refresh } = useServiceQuery(client, request);
  const quests = useMemo(
    () => archived?.missions.filter((mission) => isInRealm(mission, activeRealmId)) ?? null,
    [activeRealmId, archived],
  );
  const outposts = useServiceQuery(client, { _tag: "ListArchivedOutposts" });
  const [restoring, setRestoring] = useState<OutpostArchivePreview | null>(null);
  const shown = matchingArchivedOutpostsOf(
    (outposts.data ?? []).filter((preview) => isInRealm(preview.outpost, activeRealmId)),
    search,
  );
  const failure = error ?? outposts.error;
  const now = Date.now();
  return (
    <>
      {failure !== null && (
        <View style={styles.inlineRow}>
          <Text accessibilityRole="alert" style={styles.error}>
            {failure}
          </Text>
          <Button
            label="Retry"
            onPress={() => {
              refresh();
              outposts.refresh();
            }}
          />
        </View>
      )}
      {(quests === null || outposts.data === null) && failure === null && (
        <Text style={styles.muted}>Loading the Archive…</Text>
      )}
      {shown.length > 0 && (
        <View style={local.section}>
          <Text style={local.heading}>Outposts</Text>
          <CardRows>
            {shown.map((preview) => (
              <View key={preview.outpost.id} style={local.row}>
                <View style={local.words}>
                  <Text style={local.title}>{preview.outpost.name}</Text>
                  <Text style={local.meta}>
                    {preview.questCount} quests · {preview.loreCount} lore entries
                  </Text>
                  <Text style={local.meta}>{preview.outpost.path ?? "Tied to no folder"}</Text>
                </View>
                <Button isPrimary={false} label="Restore" onPress={() => setRestoring(preview)} />
              </View>
            ))}
          </CardRows>
        </View>
      )}
      {quests !== null && quests.length > 0 && (
        <View style={local.section}>
          <Text style={local.heading}>Quests</Text>
          <Text style={local.meta}>A quest in an archived outpost can continue once that outpost is restored.</Text>
          <CardRows>
            {quests.map((mission) => (
              <View key={mission.id} style={local.row}>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => onOpen(mission.id)}
                  style={(state) => [local.main, local.pressable, isHovered(state) && local.hovered]}
                >
                  <StateMark state={mission.state} />
                  <View style={local.words}>
                    <Text numberOfLines={2} style={local.title}>
                      {mission.title}
                    </Text>
                    <Text numberOfLines={2} style={local.meta}>
                      {questLineOf(mission)}
                    </Text>
                    <BudgetMeters use={mission.budget} />
                  </View>
                  <Text style={local.meta}>{agoOf(mission.lastActivityAt, now)}</Text>
                </Pressable>
                <ReopenQuestAction client={client} isQuiet mission={mission} />
              </View>
            ))}
          </CardRows>
        </View>
      )}
      {/* Archived Realms belong to the host, not one Realm, so the Archive lists every one of them. */}
      <ArchivedRealms client={client} search={search} />
      {quests !== null && outposts.data !== null && shown.length === 0 && quests.length === 0 && (
        <Text style={styles.muted}>
          {search.trim() === "" ? "No archived outposts or quests." : "No matching outposts or quests."}
        </Text>
      )}
      {restoring !== null && (
        <OutpostRecoveryModal
          client={client}
          initial={restoring}
          onCancel={() => setRestoring(null)}
          onRecovered={() => setRestoring(null)}
          proposed={null}
        />
      )}
    </>
  );
}
