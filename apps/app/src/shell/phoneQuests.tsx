import type { MissionId } from "@outlore/contracts";
import { type MutableRefObject, useState } from "react";
import { Text, TextInput, View } from "react-native";
import type { ServiceClient } from "../foundation/client";
import { shortAgoOf } from "../foundation/formatting";
import { listedMissions } from "../foundation/queries";
import { useStyles } from "../foundation/styles";
import { fontSizes, makeThemedStyles, stateLabels, useTheme } from "../foundation/theme";
import { useRealmListing } from "../realms";
import { Choice } from "../ui/pickers";
import { StateMark } from "../ui/stateMarks";
import { PhoneIcon } from "./phoneIcons";
import { PhoneGroup, PhoneHeading, PhoneHeadingButton, PhoneRow, PhoneScreen } from "./phoneList";
import { type QuestGrouping, questGroupsOf } from "./phoneListRules";
import { PhoneNewQuestSheet } from "./phoneNewQuestSheet";

const groupingLabels: Record<QuestGrouping, string> = { outpost: "By Outpost", status: "By status" };
const groupings: ReadonlyArray<QuestGrouping> = ["status", "outpost"];

/** How the Quests tab was last grouped and searched, kept by the screen so a quest's Back finds the list as it was. */
export type QuestListMemory = MutableRefObject<{ grouping: QuestGrouping; search: string }>;

/** The Quests tab: every quest of the Realm, searched by title and grouped by status or by Outpost. */
export function PhoneQuests({
  client,
  memory,
  onOpen,
}: {
  client: ServiceClient;
  memory: QuestListMemory;
  onOpen: (missionId: MissionId) => void;
}) {
  const styles = useStyles();
  const local = useLocalStyles();
  const { colors } = useTheme();
  const { data, error } = useRealmListing(client, listedMissions);
  const [grouping, setGrouping] = useState(memory.current.grouping);
  const [search, setSearch] = useState(memory.current.search);
  const [isStarting, setStarting] = useState(false);
  const groups = questGroupsOf(data?.missions ?? [], data?.workspaces ?? [], { grouping, search });
  const now = Date.now();
  return (
    <PhoneScreen>
      <PhoneHeading
        actions={<PhoneHeadingButton icon="plus" label="New quest" onPress={() => setStarting(true)} />}
        title="Quests"
      />
      <View style={local.field}>
        <PhoneIcon color={colors.textMuted} name="search" size={18} />
        <TextInput
          accessibilityLabel="Search quests"
          onChangeText={(next) => {
            memory.current.search = next;
            setSearch(next);
          }}
          placeholder="Search quests"
          placeholderTextColor={colors.textMuted}
          style={local.input}
          value={search}
        />
      </View>
      <View style={local.grouping}>
        <Choice
          accessibilityLabel="Group quests"
          label={(option) => groupingLabels[option]}
          onChange={(next) => {
            memory.current.grouping = next;
            setGrouping(next);
          }}
          options={groupings}
          value={grouping}
        />
      </View>
      {error !== null && (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      )}
      {data === null && error === null && <Text style={styles.muted}>Loading quests…</Text>}
      {data !== null && groups.length === 0 && (
        <Text style={styles.muted}>{search.trim() === "" ? "No quests yet." : "No quest has that title."}</Text>
      )}
      {groups.map((group) => (
        <PhoneGroup key={group.id} label={group.title}>
          {group.rows.map(({ note, quest }) => (
            <PhoneRow
              accessibilityLabel={`${quest.title}, ${stateLabels[quest.state]}, ${note}`}
              key={quest.id}
              lead={<StateMark size={14} state={quest.state} />}
              note={note}
              onPress={() => onOpen(quest.id)}
              title={quest.title}
              trailing={<Text style={local.age}>{shortAgoOf(quest.lastActivityAt, now)}</Text>}
            />
          ))}
        </PhoneGroup>
      ))}
      {isStarting && <PhoneNewQuestSheet client={client} onClose={() => setStarting(false)} onOpen={onOpen} />}
    </PhoneScreen>
  );
}

const useLocalStyles = makeThemedStyles((colors, { fonts, radii }) => ({
  age: { color: colors.textMuted, fontFamily: fonts.sans, fontSize: fontSizes.sm },
  field: {
    alignItems: "center",
    backgroundColor: colors.surface,
    borderColor: colors.borderStrong,
    borderRadius: radii.xl,
    borderWidth: 1,
    flexDirection: "row",
    gap: 8,
    minHeight: 44,
    paddingHorizontal: 12,
  },
  grouping: { alignSelf: "flex-start" },
  // A phone zooms a page whose field is set below 16.
  input: { color: colors.text, flex: 1, fontFamily: fonts.sans, fontSize: fontSizes.lg, minHeight: 42 },
}));
