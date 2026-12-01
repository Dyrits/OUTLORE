import type { Tier } from "@outlore/contracts";
import { PresetManagement } from "../editors/presetManagement";
import { Button } from "../ui/button";
import { workshopSession } from "./workshopDraft";
import { useWorkshopTabs, type WorkshopFocus } from "./workshopTabs";

/** Rename or delete a saved preset from the Workshop. */
export function PresetActions({ focus, name }: { focus: WorkshopFocus; name: string }) {
  return (
    <PresetManagement
      name={name}
      onDelete={() => workshopSession.remove(focus, name)}
      onRename={(nextName) => workshopSession.rename(focus, name, nextName)}
    />
  );
}

/**
 * Starts a new custom preset as a draft in the Companions tab, from the Companion the tab shows now (`startOf`).
 * It takes a name only when it is saved there.
 */
export function AddPreset({ startOf }: { startOf: (focus: WorkshopFocus) => Tier }) {
  const { focus, startDraft } = useWorkshopTabs();
  return <Button isPrimary={false} label="Add preset" onPress={() => startDraft(startOf(focus), focus)} />;
}
