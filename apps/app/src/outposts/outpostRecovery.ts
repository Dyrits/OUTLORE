import { type OutpostAppearance, outpostSlugOf } from "@outlore/contracts";
import { folderNameOf } from "./outpostLabels";

/** A form's real proposed values: the name as a slug, and an empty name resolves to its chosen folder's name. */
export const proposedOutpostOf = <Draft extends { name: string; path: string }>(draft: Draft) => ({
  ...draft,
  name: outpostSlugOf(draft.name) || outpostSlugOf(folderNameOf(draft.path)),
});

/** Which comparison rows differ. */
export const comparisonOf = (previous: OutpostAppearance, proposed: OutpostAppearance) => ({
  hasNameDifference: previous.name !== proposed.name,
});

/** The column chosen for each recoverable appearance field. */
export type RecoveryPicks = { name: "old" | "proposed" };

/** Applies the choice without replacing a field the owner chose to keep. */
export const recoveryAppearanceOf = (
  previous: OutpostAppearance,
  proposed: OutpostAppearance,
  picks: RecoveryPicks,
): OutpostAppearance => ({
  name: picks.name === "old" ? previous.name : proposed.name,
});
