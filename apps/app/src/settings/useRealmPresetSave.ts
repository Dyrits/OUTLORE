import type { Realm } from "@outlore/contracts";
import type { ServiceClient } from "../foundation/client";
import { useSentValue } from "./useSentValue";

type Presets = Realm["presets"];

/**
 * Saves a Realm's presets, and shows and edits from the latest sent until the host's answer reaches the screen:
 * each edit sends the whole presets, so two made before then would otherwise start from the same stale ones and undo each other.
 */
export function useRealmPresetSave(client: ServiceClient, realm: Realm) {
  const { error, latest, save, value } = useSentValue<Presets>(realm.presets, (presets) =>
    client.request({ _tag: "UpdateRealm", presets, realmId: realm.id }),
  );
  return { error, presets: latest, save, shownPresets: value };
}
