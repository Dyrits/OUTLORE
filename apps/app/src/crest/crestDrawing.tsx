import { Image } from "react-native";
import { crestDataAddressOf } from "./crestArtRules";
import { CrestFrame, type CrestFrameProps } from "./crestFrame";

// The web drawing of a Crest (decision record 0035); Android uses crestDrawing.native.tsx.

/** Draws a Crest from its SVG, or the Realm's initial when `svg` is null; on the web the SVG is an image's data address, which keeps its ids apart from every other Crest's. */
export function CrestDrawing({ svg, ...frame }: CrestFrameProps & { readonly svg: string | null }) {
  return (
    <CrestFrame
      {...frame}
      art={
        svg === null ? null : (
          <Image
            accessible={false}
            source={{ height: frame.size, uri: crestDataAddressOf(svg), width: frame.size }}
            style={{ height: frame.size, width: frame.size }}
          />
        )
      }
    />
  );
}
