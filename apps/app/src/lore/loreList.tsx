import type { DeletedLoreEntry, LoreEntry, LoreEntryId } from "@outlore/contracts";
import { useState } from "react";
import type { ServiceClient } from "../foundation/client";
import { createKeyedOwnerActions } from "../foundation/keyedOwnerActions";
import type { OwnerActionState } from "../foundation/ownerAction";
import { CardRows } from "../ui/cardRows";
import { DeletedLoreDetailPanel, LoreDetailPanel, type LoreDraft } from "./loreDetailPanel";
import { LoreEntryRow } from "./loreEntryRow";
import { DeletedLoreEntryRow } from "./loreHistory";

const idle: OwnerActionState = { error: null, isPending: false };

/**
 * Which entry is open, one at a time, with the text being rewritten beside the list and where each entry's write from
 * there stands; all of it outlasts a choice of another entry and a look at a history.
 */
export function useLoreSelection() {
  const [openId, setOpenId] = useState<LoreEntryId | null>(null);
  // One for each entry under way, so starting another keeps what was typed.
  const [drafts, setDrafts] = useState<Readonly<Record<string, LoreDraft>>>({});
  const setDraftOf = (id: LoreEntryId, next: LoreDraft | null | ((current: LoreDraft | null) => LoreDraft | null)) =>
    setDrafts((all) => {
      const { [id]: held = null, ...others } = all;
      const draft = typeof next === "function" ? next(held) : next;
      return draft === null ? others : { ...others, [id]: draft };
    });
  const [writes, setWrites] = useState<Readonly<Record<string, OwnerActionState>>>({});
  const [actionOf] = useState(() =>
    createKeyedOwnerActions((id, state) => setWrites((all) => ({ ...all, [id]: state }))),
  );
  const writeOf = (id: LoreEntryId) => ({ ...(writes[id] ?? idle), run: actionOf(id).run });
  return { drafts, openId, setDraftOf, setOpenId, writeOf };
}

type Listed = {
  readonly client: ServiceClient;
  readonly deleted: ReadonlyArray<DeletedLoreEntry>;
  readonly entries: ReadonlyArray<LoreEntry>;
  readonly onHistory: (id: LoreEntryId) => void;
  readonly selection: ReturnType<typeof useLoreSelection>;
};

/** The rows of the list. Where the page is wide a row chooses the entry shown beside it; elsewhere it opens under itself. */
export function LoreList({
  client,
  deleted,
  entries,
  isWide,
  onHistory,
  selection: { openId, setDraftOf, setOpenId },
}: Listed & { isWide: boolean }) {
  const now = Date.now();
  const toggle = (id: LoreEntryId) => setOpenId(openId === id ? null : id);
  const edit = ({ id, text }: LoreEntry) => {
    setOpenId(id);
    // An edit already under way keeps what was typed.
    setDraftOf(id, (current) => current ?? { id, text });
  };
  return (
    <CardRows>
      {entries.map((loreEntry) => (
        <LoreEntryRow
          client={client}
          isOpen={openId === loreEntry.id}
          isWide={isWide}
          key={loreEntry.id}
          loreEntry={loreEntry}
          now={now}
          onEdit={isWide ? () => edit(loreEntry) : undefined}
          onHistory={() => onHistory(loreEntry.id)}
          onToggle={() => toggle(loreEntry.id)}
        />
      ))}
      {deleted.map((loreEntry) => (
        <DeletedLoreEntryRow
          client={client}
          isOpen={openId === loreEntry.id}
          isWide={isWide}
          key={loreEntry.id}
          loreEntry={loreEntry}
          onHistory={() => onHistory(loreEntry.id)}
          onToggle={() => toggle(loreEntry.id)}
        />
      ))}
    </CardRows>
  );
}

/** The chosen entry beside the list, while the list still holds it; nothing otherwise. */
export function LoreChosenPanel({ client, deleted, entries, onHistory, selection }: Listed) {
  const { drafts, openId, setDraftOf, setOpenId, writeOf } = selection;
  const chosen = entries.find((entry) => entry.id === openId);
  if (chosen !== undefined) {
    return (
      <LoreDetailPanel
        client={client}
        draft={drafts[chosen.id] ?? null}
        key={chosen.id}
        loreEntry={chosen}
        onClose={() => setOpenId(null)}
        onDraft={(next) => setDraftOf(chosen.id, next)}
        onHistory={() => onHistory(chosen.id)}
        write={writeOf(chosen.id)}
      />
    );
  }
  const removed = deleted.find((entry) => entry.id === openId);
  if (removed === undefined) return null;
  return (
    <DeletedLoreDetailPanel
      client={client}
      key={removed.id}
      loreEntry={removed}
      onClose={() => setOpenId(null)}
      onHistory={() => onHistory(removed.id)}
      write={writeOf(removed.id)}
    />
  );
}
