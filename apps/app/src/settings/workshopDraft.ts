import type { Tier } from "@outlore/contracts";
import { useSyncExternalStore } from "react";
import { ownValue } from "../editors/presetDrafts";
import { createPresetSession } from "../editors/presetSession";
import type { Runner } from "../editors/runner";
import type { WorkshopFocus, WorkshopPreset } from "./workshopTabs";

/** The Workshop focus after renaming `focus` to `nextName`: built-in tiers keep their tier key, while custom presets move to the new name. */
export const renamedFocusOf = (focus: WorkshopFocus, nextName: string): WorkshopFocus =>
  focus.startsWith("custom:") ? `custom:${nextName}` : focus;

/**
 * The Workshop's Companion preset editing session: shared between the Workshop page and the Companions tab, which the
 * shell draws outside the page's providers.
 */
export const workshopSession = createPresetSession<WorkshopFocus>({
  added: (name) => `custom:${name}`,
  home: "Default",
  renamed: renamedFocusOf,
});

let lastPreset: WorkshopPreset = "Light";
workshopSession.subscribe(() => {
  const { selected } = workshopSession.get();
  if (selected !== "Default") lastPreset = selected;
});

/** The preset last shown in the Workshop, which discarding a new preset draft returns to. */
export const lastWorkshopPreset = (): WorkshopPreset => lastPreset;

/** Reads the Workshop preset editing session snapshot. */
export const useWorkshopSession = () =>
  useSyncExternalStore(workshopSession.subscribe, workshopSession.get, workshopSession.get);

/** The chain a new Workshop preset draft starts from: the selected live draft, else the selected saved chain (including Default's backups), else the defaults with no backups. */
export const draftSeedOf = ({
  defaults,
  defaultStack,
  drafts,
  selected,
  stack,
}: {
  defaults: Runner;
  defaultStack: Tier;
  drafts: Readonly<Record<string, Tier>>;
  selected: WorkshopFocus;
  stack: Tier | null;
}): Tier =>
  ownValue(drafts, selected) ?? (selected === "Default" ? defaultStack : stack) ?? { ...defaults, backups: [] };
