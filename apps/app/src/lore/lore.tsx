import {
  type LoreEntryId,
  LoreScope,
  type LoreStateFilter,
  type RealmId,
  type Request,
  type ThreadId,
  type WorkspaceId,
} from "@outlore/contracts";
import { useRef, useState } from "react";
import { Pressable, ScrollView, Text, TextInput, View } from "react-native";
import type { ServiceClient } from "../foundation/client";
import { useHasSidebar, useHasTopBar } from "../foundation/shellContext";
import { useStyles } from "../foundation/styles";
import { useTheme } from "../foundation/theme";
import { useServiceQuery } from "../foundation/useServiceQuery";
import { useRealmSelection, useRealms } from "../realms";
import { CardRows } from "../ui/cardRows";
import { PageHeading } from "../ui/pageHeading";
import { Choice } from "../ui/pickers";
import { LoreChangeCard, LoreProposalCard } from "./loreChanges";
import { LoreEntryRow } from "./loreEntryRow";
import { DeletedLoreEntryRow, LoreHistoryScreen } from "./loreHistory";
import { composerAfterSaveOf, loreListRequestOf } from "./loreRequests";
import { loreMatchesSearch } from "./loreRows";
import { useLoreStyles } from "./loreStyles";
import { NewLoreForm } from "./newLoreForm";

// The changes are drawn in their own file; they are re-exported so the conversation keeps importing them from here.
export { LoreChangeCard, LoreChangeLine } from "./loreChanges";

// Stored and wire names keep `intel` so existing data and agents still work: request tags (`"ListIntel"`, ...).

// Scoped lore (scoped-intel): its changes in the conversation, and the lore panel.

// The scope filter lists the scopes in the contract's order, narrowest first.
const scopes = [null, ...LoreScope.literals];
const states = [
  null,
  "Active",
  "Dormant",
  "Archived",
  "Pinned",
  "Deleted",
] as const satisfies ReadonlyArray<LoreStateFilter | null>;
const scopeNames = {
  Global: "Global",
  Realm: "Realm",
  Thread: "Quest",
  Workspace: "Outpost",
} as const satisfies Record<LoreScope, string>;

/**
 * The lore panel: the changes awaiting approval, then each lore entry with its scope, saver, and time, filtered by
 * scope. Opened from a thread it lists the lore in that thread's scope, most specific first; otherwise all.
 */
export function LoreScreen({
  client,
  onBack,
  threadId,
  title,
  workspaceId = null,
}: {
  client: ServiceClient;
  onBack: () => void;
  threadId: ThreadId | null;
  title: string;
  /** Only the lore of this outpost's own scope, as for the outpost panel's lore. */
  workspaceId?: WorkspaceId | null;
}) {
  const styles = useStyles();
  const local = useLoreStyles();
  const { colors } = useTheme();
  const hasSidebar = useHasSidebar();
  const hasTopBar = useHasTopBar();
  const [scope, setScope] = useState<LoreScope | null>(null);
  const [state, setState] = useState<LoreStateFilter | null>(null);
  const [search, setSearch] = useState("");
  // The composer open now, by the number of its lifetime, or null while it is closed; each opening is a new one.
  const [composer, setComposer] = useState<number | null>(null);
  const isAdding = composer !== null;
  const composersOpened = useRef(0);
  // Each Realm's save the host has not confirmed. It outlives the composer, so a save whose answer was lost and a retry
  // of the same text after Close and reopening are one request, which the service answers rather than makes twice.
  const unanswered = useRef(new Map<RealmId, Extract<Request, { readonly _tag: "SaveIntel" }>>());
  // One row is open at a time, so the list stays short enough to scan.
  const [openId, setOpenId] = useState<LoreEntryId | null>(null);
  const { activeRealm, activeRealmId, isActiveRealmListed } = useRealms();
  const [historyOf, setHistoryOf] = useRealmSelection<LoreEntryId>();
  const { data, error } = useServiceQuery(
    client,
    loreListRequestOf({ realmId: activeRealmId, scope, state, threadId, workspaceId }),
  );
  const entries = (data?.loreEntries ?? []).filter((entry) => loreMatchesSearch(entry, search));
  const deleted = (data?.deleted ?? []).filter((entry) => loreMatchesSearch(entry, search));
  const canWrite = threadId === null && workspaceId === null && isActiveRealmListed;
  const now = Date.now();
  // All lore is a place of the sidebar or the narrow window's menu; a thread's or an Outpost's lore is a panel to go back from.
  const isPage = (hasSidebar || hasTopBar) && threadId === null && workspaceId === null;
  const isWide = isPage && hasSidebar;
  const count = entries.length + deleted.length;
  if (historyOf !== null) {
    return <LoreHistoryScreen client={client} loreEntryId={historyOf} onBack={() => setHistoryOf(null)} />;
  }
  return (
    <View style={isPage ? local.frame : styles.screen}>
      {!isPage && (
        <View style={styles.header}>
          <Pressable onPress={onBack}>
            <Text style={styles.link}>← Back</Text>
          </Pressable>
          <Text numberOfLines={1} style={[styles.heading, styles.flex]}>
            {title}
          </Text>
        </View>
      )}
      <ScrollView
        contentContainerStyle={[local.body, isPage && local.page, isPage && !hasSidebar && local.pageNarrow]}
        style={styles.flex}
      >
        {isPage && (
          <PageHeading line="What quests remember. Entries that go unused fade." title={hasSidebar ? "Lore" : null} />
        )}
        {error !== null && <Text style={styles.error}>{error}</Text>}
        {data?.gauge != null && (
          <Text style={data.gauge.isOverWarning ? styles.error : styles.muted}>
            The lore in this quest or errand's scope takes {data.gauge.tokens} tokens of its model's{" "}
            {data.gauge.windowTokens.toLocaleString("en-US")}-token context{" "}
            {data.gauge.isSoftLimit === true ? "soft limit" : "window"}; the icon turns red past{" "}
            {data.gauge.warningPercent}%.
          </Text>
        )}
        {data && (
          <>
            {data.proposals.length > 0 && (
              <View style={styles.section}>
                <Text style={styles.label}>Proposed from how lore is used</Text>
                {data.proposals.map((proposal) => (
                  <LoreProposalCard client={client} key={proposal.id} proposal={proposal} />
                ))}
              </View>
            )}
            {data.awaiting.length > 0 && (
              <View style={styles.section}>
                <Text style={styles.label}>Waiting for your approval</Text>
                {data.awaiting.map((change) => (
                  <LoreChangeCard change={change} client={client} key={change.id} shouldNameThread />
                ))}
              </View>
            )}
            <View style={local.toolbar}>
              <TextInput
                accessibilityLabel="Search the lore"
                onChangeText={setSearch}
                placeholder="Search the lore…"
                placeholderTextColor={colors.textMuted}
                style={local.search}
                value={search}
              />
              {/* An outpost's lore is all of its own scope, so there is nothing to choose between. */}
              {workspaceId === null && (
                <View style={isPage && !hasSidebar && local.scopeRow}>
                  <Choice
                    accessibilityLabel="Scope"
                    isSegmented={isPage}
                    isStretched={isPage && !hasSidebar}
                    label={(choice) => (choice === null ? (isPage ? "All" : "All scopes") : scopeNames[choice])}
                    onChange={setScope}
                    options={scopes}
                    value={scope}
                  />
                </View>
              )}
              <Choice
                accessibilityLabel="State"
                label={(choice) => (choice === null ? "Any state" : choice)}
                onChange={setState}
                options={states}
                value={state}
              />
              {/* The page of all lore is where the owner writes lore at the active Realm's scope. */}
              {canWrite && (
                <Pressable
                  accessibilityLabel="Add lore"
                  accessibilityRole="button"
                  aria-expanded={isAdding}
                  onPress={() => setComposer(isAdding ? null : ++composersOpened.current)}
                  style={local.add}
                >
                  <Text style={local.addText}>{isAdding ? "Close" : "+ Add lore"}</Text>
                </Pressable>
              )}
            </View>
            {canWrite && composer !== null && (
              <View style={local.composer}>
                <NewLoreForm
                  client={client}
                  // A save that is answered after the composer was closed and opened again leaves the new one open.
                  onSaved={() => setComposer((open) => composerAfterSaveOf(open, composer))}
                  realmId={activeRealmId}
                  realmName={activeRealm.name}
                  unanswered={unanswered}
                />
              </View>
            )}
            {entries.length === 0 && deleted.length === 0 && (
              <Text style={styles.muted}>
                {search.trim() !== ""
                  ? "No lore matches your search."
                  : state === "Deleted"
                    ? "No deleted lore."
                    : "No lore here yet."}
              </Text>
            )}
            {count > 0 && (
              <Text style={local.count}>
                {count} {count === 1 ? "entry" : "entries"}
              </Text>
            )}
            {count > 0 && (
              <CardRows>
                {entries.map((loreEntry) => (
                  <LoreEntryRow
                    client={client}
                    isOpen={openId === loreEntry.id}
                    isWide={isWide}
                    key={loreEntry.id}
                    loreEntry={loreEntry}
                    now={now}
                    onHistory={() => setHistoryOf(loreEntry.id)}
                    onToggle={() => setOpenId(openId === loreEntry.id ? null : loreEntry.id)}
                  />
                ))}
                {deleted.map((loreEntry) => (
                  <DeletedLoreEntryRow
                    client={client}
                    isOpen={openId === loreEntry.id}
                    isWide={isWide}
                    key={loreEntry.id}
                    loreEntry={loreEntry}
                    onHistory={() => setHistoryOf(loreEntry.id)}
                    onToggle={() => setOpenId(openId === loreEntry.id ? null : loreEntry.id)}
                  />
                ))}
              </CardRows>
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
}
