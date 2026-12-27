import { type MutableRefObject, useContext, useState } from "react";
import { Text, View } from "react-native";
import type { ServiceClient } from "../foundation/client";
import { listedMissions } from "../foundation/queries";
import { PhoneSearchContext } from "../foundation/shellContext";
import { useStyles } from "../foundation/styles";
import { useServiceQuery } from "../foundation/useServiceQuery";
import { useRealmListing, useRealms } from "../realms";
import { Button } from "../ui/button";
import { Choice } from "../ui/pickers";
import { InboxRowView } from "./inboxRowView";
import {
  type InboxFilter,
  type InboxOpeners,
  inboxOutpostNameOf,
  inboxRowKeyOf,
  inboxSectionsShownOf,
  openInboxRow,
} from "./inboxRules";
import { PhoneGroup, PhoneHeading, PhoneHeadingButton, PhoneScreen } from "./phoneList";
import { realmUnreachableNoteOf } from "./realmSidebar";

const filterLabels: Record<InboxFilter, string> = { all: "All", needs: "Needs you", unread: "Unread" };
const filters: ReadonlyArray<InboxFilter> = ["all", "needs", "unread"];

const emptyLines: Record<InboxFilter, string> = {
  all: "Nothing needs you.",
  needs: "Nothing needs you.",
  unread: "Nothing is unread.",
};

/** The Inbox tab's filter, kept by the screen so Back from a quest finds the list as it was. */
export type InboxFilterMemory = MutableRefObject<InboxFilter>;

/**
 * The phone's first tab: what waits on the owner in the active Realm, each row opening the exact quest, errand, or
 * channel, with the search that opens Quick open.
 */
export function PhoneInbox({
  client,
  memory,
  ...openers
}: { client: ServiceClient; memory: InboxFilterMemory } & InboxOpeners) {
  const styles = useStyles();
  const openSearch = useContext(PhoneSearchContext);
  const { activeRealm, activeRealmId, isUnreachable } = useRealms();
  const { data, error, refresh } = useServiceQuery(client, { _tag: "ReadInbox", realmId: activeRealmId });
  const { data: listing } = useRealmListing(client, listedMissions);
  const [filter, setFilter] = useState(memory.current);
  const outpostsById = new Map((listing?.workspaces ?? []).map((outpost) => [outpost.id, outpost]));
  const sections = inboxSectionsShownOf(data?.rows ?? [], filter);
  const now = Date.now();
  return (
    <PhoneScreen>
      <PhoneHeading
        actions={<PhoneHeadingButton icon="search" label="Search" onPress={openSearch} />}
        note={
          isUnreachable
            ? realmUnreachableNoteOf(activeRealm.hostName)
            : `${activeRealm.name} on ${activeRealm.hostName}`
        }
        title="Inbox"
      />
      <View style={{ alignSelf: "flex-start" }}>
        <Choice
          accessibilityLabel="Show"
          label={(option) => filterLabels[option]}
          onChange={(next) => {
            memory.current = next;
            setFilter(next);
          }}
          options={filters}
          value={filter}
        />
      </View>
      {error !== null && (
        <View style={{ gap: 8 }}>
          <Text accessibilityRole="alert" style={styles.error}>
            {error}
          </Text>
          <Button label="Retry" onPress={refresh} />
        </View>
      )}
      {data === null && error === null && <Text style={styles.muted}>Loading Inbox…</Text>}
      {data !== null && sections.length === 0 && <Text style={styles.muted}>{emptyLines[filter]}</Text>}
      {sections.map((section) => (
        <PhoneGroup key={section.kind} label={section.title}>
          {section.rows.map((row) => (
            // The group draws the hairlines, so each row is drawn as a first one.
            <InboxRowView
              isFirst
              key={inboxRowKeyOf(row)}
              now={now}
              onPress={() => openInboxRow(row, outpostsById, openers)}
              outpostName={inboxOutpostNameOf(row, outpostsById)}
              row={row}
            />
          ))}
        </PhoneGroup>
      ))}
    </PhoneScreen>
  );
}
