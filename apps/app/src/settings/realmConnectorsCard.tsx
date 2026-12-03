import type { Realm } from "@outlore/contracts";
import { ConnectorChoicePanel } from "../connectors";
import type { ServiceClient } from "../foundation/client";
import { SettingsCard } from "./settingsParts";

/** The connectors every quest of one Realm starts with, at the Realm's own level between the host and its Outposts. */
export function RealmConnectorsCard({ client, realm }: { client: ServiceClient; realm: Realm }) {
  return (
    <SettingsCard
      icon="layers"
      summary={`Which connectors a quest of ${realm.name} starts with`}
      title={`Connectors of ${realm.name}`}
    >
      {/* Keyed by Realm, so a switch never shows one Realm's choices with buttons that save to another. */}
      <ConnectorChoicePanel client={client} key={realm.id} level={{ _tag: "Realm", realmId: realm.id }} />
    </SettingsCard>
  );
}
