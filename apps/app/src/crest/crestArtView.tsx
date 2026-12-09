import { crestArt } from "./art/crestArt.generated";
import { crestArtOf } from "./crestArtRules";
import { CrestDrawing } from "./crestDrawing";
import type { CrestFrameProps } from "./crestFrame";

// A Crest by its number, the same on every platform (decision record 0035); only its drawing differs, in
// crestDrawing.tsx for the web and crestDrawing.native.tsx for Android.

/** Draws the Crest with this number from the art the app holds, or the Realm's initial for a number it does not hold. */
export function CrestArtView({ number, ...frame }: CrestFrameProps & { readonly number: number }) {
  return <CrestDrawing {...frame} svg={crestArtOf(number, crestArt)} />;
}
