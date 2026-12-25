/** The family the Outlore theme asks for, registered by `webFonts` in a browser and by expo-font on Android. */
export const outloreFamily = "Schibsted Grotesk";

/** The typeface files served from `public/fonts`, and the weight and style each one draws. */
export const webFontFaces = [
  { file: "SchibstedGrotesk_400Regular.ttf", style: "normal", weight: 400 },
  { file: "SchibstedGrotesk_400Regular_Italic.ttf", style: "italic", weight: 400 },
  { file: "SchibstedGrotesk_500Medium.ttf", style: "normal", weight: 500 },
  { file: "SchibstedGrotesk_600SemiBold.ttf", style: "normal", weight: 600 },
  { file: "SchibstedGrotesk_700Bold.ttf", style: "normal", weight: 700 },
] as const;

/** The CSS that registers each face under the family name (CHG-1065). */
export const webFontCssOf = (faces: typeof webFontFaces) =>
  faces
    .map(
      ({ file, style, weight }) =>
        `@font-face { font-family: "${outloreFamily}"; src: url("/fonts/${file}") format("truetype"); font-style: ${style}; font-weight: ${weight}; font-display: swap; }`,
    )
    .join("\n");
