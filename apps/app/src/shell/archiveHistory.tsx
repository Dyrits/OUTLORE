import type { MissionId } from "@outlore/contracts";
import { useMemo } from "react";
import { Pressable, Text, View } from "react-native";
import type { ServiceClient } from "../foundation/client";
import { agoOf } from "../foundation/formatting";
import { useStyles } from "../foundation/styles";
import { useServiceQuery } from "../foundation/useServiceQuery";
import { useRealms } from "../realms";
import { Button } from "../ui/button";
import { CardRows } from "../ui/cardRows";
import { isHovered } from "../ui/pointer";
import { useArchiveStyles } from "./archiveStyles";
import { chroniclePhrases, historyOf } from "./chronicleFeed";

/** The Archive's History: the Realm's Chronicle by day, each event opening its quest where it has one. */
export function ArchiveHistory({ client, onOpen }: { client: ServiceClient; onOpen: (id: MissionId) => void }) {
  const styles = useStyles();
  const local = useArchiveStyles();
  const { activeRealmId } = useRealms();
  const chronicle = useServiceQuery(client, { _tag: "ReadChronicle", realmId: activeRealmId });
  const now = Date.now();
  const days = useMemo(() => historyOf(chronicle.data ?? [], now), [chronicle.data, now]);
  return (
    <>
      {chronicle.error !== null && (
        <View style={styles.inlineRow}>
          <Text accessibilityRole="alert" style={styles.error}>
            {chronicle.error}
          </Text>
          <Button label="Retry" onPress={chronicle.refresh} />
        </View>
      )}
      {chronicle.data === null && chronicle.error === null && <Text style={styles.muted}>Loading history…</Text>}
      {chronicle.data !== null && days.length === 0 && <Text style={styles.muted}>No history yet.</Text>}
      {days.map((day) => (
        <View key={day.heading} style={local.section}>
          <Text style={local.heading}>{day.heading}</Text>
          <CardRows>
            {day.items.map((item) => (
              <Pressable
                accessibilityLabel={`${chroniclePhrases[item.kind]} ${item.title}`}
                accessibilityRole={item.missionId === null ? "none" : "button"}
                disabled={item.missionId === null}
                key={item.id}
                onPress={() => {
                  if (item.missionId !== null) onOpen(item.missionId);
                }}
                style={(state) => [
                  local.row,
                  item.missionId !== null && local.pressable,
                  item.missionId !== null && isHovered(state) && local.hovered,
                ]}
              >
                <View style={local.words}>
                  <Text style={local.title}>{item.title}</Text>
                  <Text style={local.meta}>{chroniclePhrases[item.kind]}</Text>
                </View>
                <Text style={local.meta}>{agoOf(item.at, now)}</Text>
              </Pressable>
            ))}
          </CardRows>
        </View>
      ))}
    </>
  );
}
