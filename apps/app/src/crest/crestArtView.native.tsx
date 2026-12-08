import { SvgXml } from "react-native-svg";
import { crestArt } from "./art/crestArt.generated";
import { crestArtOf } from "./crestArtRules";
import { CrestFrame, type CrestFrameProps } from "./crestFrame";

// The Android drawing of a Crest (decision record 0035); the web uses crestArtView.tsx. The import prefixed every id with
// the Crest's number, so two Crests drawn side by side never share a gradient or a clip. Unproved on a phone until the
// owner's live check (realm-workspaces task 46).

/** Draws a Crest from its SVG with `react-native-svg`, or the Realm's initial when `svg` is null. */
export function CrestDrawing({ svg, ...frame }: CrestFrameProps & { readonly svg: string | null }) {
  return (
    <CrestFrame {...frame} art={svg === null ? null : <SvgXml height={frame.size} width={frame.size} xml={svg} />} />
  );
}

/** Draws the Crest with this number from the art the app holds, or the Realm's initial for a number it does not hold. */
export function CrestArtView({ number, ...frame }: CrestFrameProps & { readonly number: number }) {
  return <CrestDrawing {...frame} svg={crestArtOf(number, crestArt)} />;
}
