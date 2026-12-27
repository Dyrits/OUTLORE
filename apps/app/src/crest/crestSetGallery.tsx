import type { ReactNode } from "react";
import { crestIndex } from "./art/crestIndex.generated";
import { CrestArtView } from "./crestArtView";
import { CrestGallery } from "./crestGallery";
import type { CrestSearchEntry } from "./crestSearch";

const cellSize = 40;

/** Draws one gallery cell's Crest with the art the app holds. */
export const renderCrestArt = (entry: CrestSearchEntry): ReactNode => (
  <CrestArtView name={entry.name} number={entry.number} size={cellSize} />
);

/** The gallery of every Crest the app holds (decision record 0035), drawn with the Crest view. */
export function CrestSetGallery({
  isCompact = false,
  onSelect,
  selected,
}: {
  isCompact?: boolean;
  onSelect: (number: number) => void;
  selected: number;
}) {
  return (
    <CrestGallery
      entries={crestIndex}
      isCompact={isCompact}
      onSelect={onSelect}
      renderCrest={renderCrestArt}
      selected={selected}
    />
  );
}
