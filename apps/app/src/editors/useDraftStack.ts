import type { Tier } from "@outlore/contracts";
import { useState } from "react";
import { type OwnDraft, shownStackOf } from "./presetDrafts";
import { isSameStack } from "./presets";

/**
 * A stack the owner edits against the saved one; nothing is saved by editing.
 * The caller saves `shown` or calls `discard`.
 */
export function useDraftStack(saved: Tier, initial: Tier | null = null) {
  const [own, setOwn] = useState<OwnDraft | null>(initial === null ? null : { editedFrom: saved, value: initial });
  const shown = shownStackOf(own, saved);
  return {
    discard: () => setOwn(null),
    edit: (value: Tier) => setOwn({ editedFrom: saved, value }),
    isChanged: !isSameStack(shown, saved),
    shown,
  };
}
