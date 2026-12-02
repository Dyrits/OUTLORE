import type { ConnectorChoiceCard, ConnectorChoiceLevel } from "@outlore/contracts";
import { Effect } from "effect";
import { SqlClient } from "effect/sql";
import { invalid, notFound } from "../core/index.ts";
import type { ConnectorChoices, SwitchChoice } from "./availability.ts";
import { entryOf } from "./catalog.ts";
import { appleConnectionNeedOf } from "./connectorNeeds.ts";
import { readStanding, type StateDependencies } from "./connectorState.ts";
import { hasOutpost, readConnectorRecords, readPlacement } from "./connectorStore.ts";

// What an outpost's or a quest's panel reads of the connectors (connectors specification, Where a connector is available): each installed connector's own choice at that level, and what Inherit would give there.

type Level = ConnectorChoiceLevel;

/** What a level stores and what it inherits, given the stored choices and, for a quest, its placement. */
const choicesAt = (level: Level, choices: ConnectorChoices, placementOutpostId: string | null) => {
  if (level._tag === "Borderlands")
    return { choice: choices.borderlands, inherited: "On", inheritedFrom: null } as const;
  if (level._tag === "Outpost")
    return { choice: choices.outposts.get(level.outpostId) ?? null, inherited: "On", inheritedFrom: null } as const;
  // A quest inherits from its placement, which is its outpost or else the Borderlands, never both.
  const placement =
    placementOutpostId === null ? choices.borderlands : (choices.outposts.get(placementOutpostId) ?? null);
  return {
    choice: choices.quests.get(level.missionId) ?? null,
    inherited: (placement ?? "On") satisfies SwitchChoice,
    inheritedFrom: placement === null ? null : placementOutpostId === null ? "Borderlands" : "Outpost",
  } as const;
};

/** Reads every installed connector's choice at one level, in install order; one being removed is left out. */
export const readChoiceCards = Effect.fnUntraced(function* (dependencies: StateDependencies, level: Level) {
  const provided = Effect.provideService(SqlClient.SqlClient, dependencies.sql);
  if (level._tag === "Outpost" && !(yield* hasOutpost(level.outpostId).pipe(provided)))
    return yield* notFound("No such outpost.");
  let placementOutpostId: string | null = null;
  if (level._tag === "Quest") {
    const placement = yield* readPlacement(level.missionId).pipe(provided);
    if (placement === null) return yield* notFound("No such quest.");
    if (placement.isChronicler)
      return yield* invalid("Chronicler follows each connector's global switch alone: it has no choices of its own.");
    placementOutpostId = placement.outpostId;
  }
  const cards: Array<ConnectorChoiceCard> = [];
  for (const record of yield* readConnectorRecords.pipe(provided)) {
    const entry = entryOf(dependencies.catalog, record.id);
    if (entry === null || record.isRemoving) continue;
    const standing = yield* readStanding(dependencies, entry, record);
    cards.push({
      ...choicesAt(level, standing.choices, placementOutpostId),
      connectorId: entry.id,
      isEnabled: record.isEnabled,
      name: entry.name,
      state:
        standing.isConnected &&
        !dependencies.listing.hasFailedListing(entry.id) &&
        (entry.apps.length === 0 || appleConnectionNeedOf(dependencies.permissions, record) === null)
          ? "Ready"
          : "NeedsConnecting",
    });
  }
  return cards;
});
