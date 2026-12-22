import { LoreHistoryEntryId } from "@outlore/contracts";
import { connectHeldHost } from "./heldHost";

const journal = { briefing: "", briefingTokens: 0, entries: [], limit: 2_000, missionId: "quest", version: 1 };

/** A held host that answers the lore screens' two reads and accepts each of their writes with its own result. */
export const connectLoreHost = () =>
  connectHeldHost({
    reads: {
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
    },
    results: { AddJournalEntry: journal, RewriteBriefing: journal, SaveIntel: "saved" },
  });
