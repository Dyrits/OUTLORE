import type { ConnectorChoiceCard, ConnectorChoiceLevel, RealmId } from "@outlore/contracts";
import { Effect, Match } from "effect";
import { SqlClient } from "effect/sql";
import { invalid, notFound } from "../core/index.ts";
import { readOutpostRealm, readQuestPlacement } from "../work/questPlacement.ts";
import type { ConnectorChoices, SwitchChoice } from "./availability.ts";
import { entryOf } from "./catalog.ts";
import { appleConnectionNeedOf } from "./connectorNeeds.ts";
import { readStanding, type StateDependencies } from "./connectorState.ts";
import { hasRealm, isChroniclerQuest, readConnectorRecords } from "./connectorStore.ts";

// What a Realm's, a Realm's Borderlands', an outpost's, or a quest's panel reads of the connectors (connectors specification, Where a connector is available): each installed connector's own choice at that level, and what Inherit would give there.

/** Where a level stands: the outpost its quest is in (null for a Realm's Borderlands) and its Realm. */
type Placement = { readonly outpostId: string | null; readonly realmId: RealmId };

/** What Inherit gives at a level and the level it comes from, or null when nothing is stored above and it is On. */
type Inherit = Pick<ConnectorChoiceCard, "inherited" | "inheritedFrom">;

/** The Realm is the top level: nothing above it, so Inherit is On. */
const inheritNothing = { inherited: "On", inheritedFrom: null } satisfies Inherit;

/** What Inherit gives below a level that may hold a choice: that choice, else On. */
const inheritFrom = (
  above: SwitchChoice | undefined,
  origin: NonNullable<ConnectorChoiceCard["inheritedFrom"]>,
): Inherit => (above === undefined ? inheritNothing : { inherited: above, inheritedFrom: origin });

/** What a level stores and what it inherits, given the stored choices and where the level is placed. */
const choicesAt = (level: ConnectorChoiceLevel, choices: ConnectorChoices, placement: Placement) => {
  const inheritFromRealm = inheritFrom(choices.realms.get(placement.realmId), "Realm");
  const choice = Match.valueTags(level, {
    Borderlands: ({ realmId }) => choices.borderlands.get(realmId),
    Outpost: ({ outpostId }) => choices.outposts.get(outpostId),
    Quest: ({ missionId }) => choices.quests.get(missionId),
    Realm: ({ realmId }) => choices.realms.get(realmId),
  });
  // A quest inherits from its placement (its outpost, or its own Realm's Borderlands), else its Realm, else On.
  const abovePlacement =
    placement.outpostId === null
      ? inheritFrom(choices.borderlands.get(placement.realmId), "Borderlands")
      : inheritFrom(choices.outposts.get(placement.outpostId), "Outpost");
  const inherit = Match.valueTags(level, {
    Borderlands: () => inheritFromRealm,
    Outpost: () => inheritFromRealm,
    Quest: () => (abovePlacement.inheritedFrom === null ? inheritFromRealm : abovePlacement),
    Realm: () => inheritNothing,
  });
  return { choice: choice ?? null, ...inherit } satisfies Pick<
    ConnectorChoiceCard,
    "choice" | "inherited" | "inheritedFrom"
  >;
};

/** Where the level stands, or the refusal the owner reads when the Realm, outpost or quest does not exist (or is Chronicler's). */
const readLevelPlacement = (dependencies: StateDependencies, level: ConnectorChoiceLevel) => {
  const provided = Effect.provideService(SqlClient.SqlClient, dependencies.sql);
  const requireRealm = Effect.fnUntraced(function* (realmId: RealmId) {
    if (!(yield* hasRealm(realmId).pipe(provided))) return yield* notFound("No such Realm.");
    return { outpostId: null, realmId } satisfies Placement;
  });
  return Match.valueTags(level, {
    Borderlands: ({ realmId }) => requireRealm(realmId),
    Outpost: ({ outpostId }) =>
      Effect.gen(function* () {
        const realmId = yield* readOutpostRealm(outpostId).pipe(provided);
        if (realmId === null) return yield* notFound("No such outpost.");
        return { outpostId, realmId } satisfies Placement;
      }),
    Quest: ({ missionId }) =>
      Effect.gen(function* () {
        const placement = yield* readQuestPlacement(missionId).pipe(provided);
        if (placement === null) return yield* notFound("No such quest.");
        if (yield* isChroniclerQuest(missionId).pipe(provided))
          return yield* invalid(
            "Chronicler follows each connector's global switch alone: it has no choices of its own.",
          );
        return placement satisfies Placement;
      }),
    Realm: ({ realmId }) => requireRealm(realmId),
  });
};

/** Reads every installed connector's choice at one level, in install order; one being removed is left out. */
export const readChoiceCards = Effect.fnUntraced(function* (
  dependencies: StateDependencies,
  level: ConnectorChoiceLevel,
) {
  const provided = Effect.provideService(SqlClient.SqlClient, dependencies.sql);
  const placement = yield* readLevelPlacement(dependencies, level);
  const cards: Array<ConnectorChoiceCard> = [];
  for (const record of yield* readConnectorRecords.pipe(provided)) {
    const entry = entryOf(dependencies.catalog, record.id);
    if (entry === null || record.isRemoving) continue;
    const standing = yield* readStanding(dependencies, entry, record);
    cards.push({
      ...choicesAt(level, standing.choices, placement),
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
