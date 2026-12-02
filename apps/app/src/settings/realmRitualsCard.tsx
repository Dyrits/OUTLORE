import type { Realm } from "@outlore/contracts";
import { useState } from "react";
import { Text, View } from "react-native";
import type { ServiceClient } from "../foundation/client";
import { useStyles } from "../foundation/styles";
import { useServiceQuery } from "../foundation/useServiceQuery";
import { RitualSwitch, RunNowButton, scheduleLineOf } from "../rituals/ritualCard";
import { useRitualStyles } from "../rituals/ritualStyles";
import { SettingsCard } from "./settingsParts";

/** The Rituals of one Realm's Outposts and Borderlands, with their switches and their Run now. */
export function RealmRitualsCard({ client, realm }: { client: ServiceClient; realm: Realm }) {
  const styles = useStyles();
  const ritualStyles = useRitualStyles();
  const { data, error } = useServiceQuery(client, { _tag: "ListRituals", realmId: realm.id });
  const [rowError, setRowError] = useState<string | null>(null);
  return (
    <SettingsCard
      icon="hourglass"
      summary={`The Rituals of every Outpost of ${realm.name}, and of its Borderlands`}
      title={`Rituals of ${realm.name}`}
    >
      {error !== null && <Text style={styles.error}>{error}</Text>}
      {data === null && error === null && <Text style={styles.muted}>Reading the Rituals…</Text>}
      {data?.length === 0 && <Text style={styles.muted}>No Rituals in this Realm yet.</Text>}
      {data?.map((ritual) => (
        <View key={ritual.id} style={ritualStyles.facts}>
          <Text style={ritualStyles.cardTitle}>{ritual.title}</Text>
          {scheduleLineOf(ritual, ritualStyles)}
          <View style={ritualStyles.actions}>
            <RitualSwitch client={client} isDisabled={ritual.isOutpostArchived} onError={setRowError} ritual={ritual} />
            <RunNowButton
              client={client}
              isBlocked={ritual.isOutpostArchived}
              isUnderway={ritual.lastRunState === "Underway"}
              onError={setRowError}
              ritualId={ritual.id}
            />
          </View>
        </View>
      ))}
      {rowError !== null && (
        <Text accessibilityRole="alert" style={styles.error}>
          {rowError}
        </Text>
      )}
    </SettingsCard>
  );
}
