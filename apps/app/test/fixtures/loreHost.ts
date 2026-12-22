import { LoreHistoryEntryId, type Request } from "@outlore/contracts";
import type { OpenTransport, TransportHandlers } from "@outlore/controller";
import { act } from "react";
import { ServiceClient } from "../../src/foundation/client";
import { flush } from "./fakeRealmHost";

const noop = () => {};

const journal = { briefing: "", briefingTokens: 0, entries: [], limit: 2_000, missionId: "quest", version: 1 };

/** A host that answers the lore screens' two reads and keeps every write until the test answers it. */
export const connectLoreHost = async () => {
  let handlers: TransportHandlers | null = null;
  const writes: Array<{ readonly id: string; readonly request: Request }> = [];
  const reads: Partial<Record<Request["_tag"], unknown>> = {
    ReadIntelHistory: {
      entries: [
        {
          actor: "Owner",
          actorTitle: null,
          approvedAt: null,
          at: 1_000,
          canUndo: true,
          id: LoreHistoryEntryId.make("history"),
          kind: "Edited",
          loreEntryId: "entry",
          previousText: "Before",
          scopeLabel: "Workspace atlas",
          text: "After",
          undid: null,
          undoneAt: null,
        },
      ],
      isDeleted: false,
      loreEntryId: "entry",
    },
    ReadJournal: journal,
  };
  // What the host answers a write it accepts.
  const results: Partial<Record<Request["_tag"], unknown>> = {
    AddJournalEntry: journal,
    EditIntel: null,
    RewriteBriefing: journal,
    SaveIntel: "saved",
  };
  const open: OpenTransport = (next) => {
    handlers = next;
    queueMicrotask(next.onOpen);
    return {
      close: noop,
      isOpen: true,
      send: (raw) => {
        const frame = JSON.parse(raw) as { readonly id: string; readonly request: Request };
        const value = reads[frame.request._tag];
        if (value === undefined) writes.push(frame);
        else queueMicrotask(() => handlers?.onText(JSON.stringify({ _tag: "Success", id: frame.id, value })));
      },
    };
  };
  const client = await ServiceClient.connectThrough(open, "lore-host");
  const refuseAll = () =>
    act(async () => {
      for (const { id } of writes) {
        const error = { kind: "InvalidInput", message: "Not now." };
        handlers?.onText(JSON.stringify({ _tag: "Failure", error, id }));
      }
      await flush();
    });
  /** Accepts the writes sent so far, or only the first `count` of them. */
  const confirmAll = (count = writes.length) =>
    act(async () => {
      for (const { id, request } of writes.slice(0, count)) {
        handlers?.onText(JSON.stringify({ _tag: "Success", id, value: results[request._tag] }));
      }
      await flush();
    });
  return { client, confirmAll, refuseAll, sent: () => writes.map((write) => write.request._tag), writes };
};
