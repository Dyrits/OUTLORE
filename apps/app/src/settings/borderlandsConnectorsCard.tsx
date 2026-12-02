import { Text } from "react-native";
import { ConnectorChoicePanel } from "../connectors";
import type { ServiceClient } from "../foundation/client";
import { useStyles } from "../foundation/styles";
import { realmKeyOf, useRealms } from "../realms";
import { SettingsCard } from "./settingsParts";

/**
 * The connectors a Borderlands quest of the active Realm starts with. The Realm is named, and its choices wait until the
 * host has listed it, so a change never goes to a Realm standing in for the one remembered (ADR 0030).
 */
export function BorderlandsConnectorsCard({ client }: { client: ServiceClient }) {
  const styles = useStyles();
  const { activeRealm, activeRealmId, isActiveRealmListed } = useRealms();
  const summary = isActiveRealmListed
    ? `Which connectors a quest of ${activeRealm.name} starts with`
    : "Which connectors a quest starts with";
  return (
    <SettingsCard icon="layers" summary={summary} title="The Borderlands">
      {isActiveRealmListed ? (
        // Keyed by Realm, so a switch never shows one Realm's choices with buttons that save to another.
        <ConnectorChoicePanel
          client={client}
          key={realmKeyOf(activeRealm)}
          level={{ _tag: "Borderlands", realmId: activeRealmId }}
        />
      ) : (
        <Text style={styles.muted}>Waiting for the host to list its Realms…</Text>
      )}
    </SettingsCard>
  );
}
