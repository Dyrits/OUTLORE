import type { RealmId } from "@outlore/contracts";
import { Fragment, useState } from "react";
import { Text } from "react-native";
import { messageOf, type ServiceClient } from "../foundation/client";
import { useStyles } from "../foundation/styles";
import { useServiceQuery } from "../foundation/useServiceQuery";
import { useRealmCreation } from "../realmManagement";
import { useRealms } from "../realms";
import { Button } from "../ui/button";
import { SortableItem } from "../ui/sortable";
import { RealmAppearanceCard } from "./realmAppearanceCard";
import { RealmCompanionCard } from "./realmCompanionCard";
import { RealmConnectorsCard } from "./realmConnectorsCard";
import { RealmDeleteCard } from "./realmDeleteCard";
import { RealmIdentityCard } from "./realmIdentityCard";
import { RealmPresetsCard } from "./realmPresetsCard";
import { RealmRitualsCard } from "./realmRitualsCard";
import { RealmRow } from "./realmRow";
import { movedRealmIdsOf } from "./realmSettingsRules";
import { SettingsCard } from "./settingsParts";

/** The Workshop's Realms section: the host's Realms in their pill's order, the chosen one's settings beneath. */
export function RealmSettingsSection({ client }: { client: ServiceClient }) {
  const styles = useStyles();
  const { activeRealmId } = useRealms();
  const { open: openRealmCreation } = useRealmCreation();
  const { data: realms, error } = useServiceQuery(client, { _tag: "ListRealms" });
  const [chosenId, setChosenId] = useState<RealmId | null>(null);
  const [reorderError, setReorderError] = useState<string | null>(null);
  const chosen = realms?.find((realm) => realm.id === (chosenId ?? activeRealmId)) ?? realms?.[0] ?? null;
  const move = (from: number, to: number) => {
    if (realms === null) return;
    setReorderError(null);
    const realmIds = movedRealmIdsOf(
      realms.map((realm) => realm.id),
      from,
      to,
    );
    client.request({ _tag: "ReorderRealms", realmIds }).catch((reason) => setReorderError(messageOf(reason)));
  };
  return (
    <>
      <SettingsCard icon="shield" summary="The Realms of this host, in the order the pill shows them" title="Realms">
        {error !== null && <Text style={styles.error}>{error}</Text>}
        {realms === null && error === null && <Text style={styles.muted}>Reading the Realms…</Text>}
        {realms?.length === 0 && <Text style={styles.muted}>No Realms on this host.</Text>}
        {realms?.map((realm, index) => (
          <SortableItem index={index} key={realm.id} onMove={move}>
            {(grip) => (
              <RealmRow
                grip={grip}
                isActive={realm.id === activeRealmId}
                isChosen={chosen?.id === realm.id}
                isFirst={index === 0}
                isLast={index === realms.length - 1}
                onChoose={() => setChosenId(realm.id)}
                onMove={(step) => move(index, index + step)}
                realm={realm}
              />
            )}
          </SortableItem>
        ))}
        {reorderError !== null && (
          <Text accessibilityRole="alert" style={styles.error}>
            {reorderError}
          </Text>
        )}
        <Button isPrimary={false} label="Create a Realm" onPress={openRealmCreation} />
      </SettingsCard>
      {chosen !== null && (
        // Keyed by Realm, so no draft, error, or confirmation of one Realm is ever shown for another.
        <Fragment key={chosen.id}>
          <RealmIdentityCard client={client} realm={chosen} />
          <RealmAppearanceCard client={client} realm={chosen} />
          <RealmCompanionCard client={client} realm={chosen} />
          <RealmPresetsCard client={client} realm={chosen} />
          <RealmConnectorsCard client={client} realm={chosen} />
          <RealmRitualsCard client={client} realm={chosen} />
          <RealmDeleteCard
            client={client}
            isLastRealm={realms?.length === 1}
            onDeleted={() => setChosenId(null)}
            realm={chosen}
          />
        </Fragment>
      )}
    </>
  );
}
