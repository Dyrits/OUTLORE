import { outpostSlugOf, type RealmId } from "@outlore/contracts";
import { Effect } from "effect";
import { invalid } from "../core/index.ts";
import { hasActiveOutpostName } from "./outpostResolution.ts";

/**
 * Names are labels written like a Slack channel (lowercase words joined by hyphens), so the name asked for is kept as its
 * slug. An active collision within the same Realm needs acknowledgement, never a uniqueness constraint.
 */
export const validateOutpostName = Effect.fn("validateOutpostName")(function* (
  name: string,
  exceptId: string | null,
  shouldAllowDuplicateName: boolean,
  realmId: RealmId | null = null,
) {
  const trimmed = outpostSlugOf(name);
  if (trimmed === "" || trimmed.length > 80)
    return yield* invalid("An outpost needs a name of 1 to 80 characters, with letters or digits.");
  if (!shouldAllowDuplicateName) {
    if (yield* hasActiveOutpostName(trimmed, exceptId, realmId))
      return yield* invalid(`Another active outpost is named "${trimmed}". Confirm to use this name.`);
  }
  return trimmed;
});
