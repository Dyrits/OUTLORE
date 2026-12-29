import { ClassicThemeName } from "@outlore/contracts";
import type { ColorScheme } from "./colorSchemeRules";
import { type Palette, palettes } from "./palettes";
import { outloreThemeStyle, sharedThemeStyle, type ThemeStyle } from "./themeStyle";

// The registry of ready-made themes (decision record 0035): what each is called, its colors in both Looks, and its style.

/** One ready-made theme of the gallery. */
export type GalleryTheme = {
  readonly label: string;
  readonly name: ClassicThemeName;
  readonly palettes: Readonly<Record<ColorScheme, Palette>>;
  readonly style: ThemeStyle;
};

const entries = {
  BlackAndWhite: { label: "Black & white", palettes: palettes.mono, style: sharedThemeStyle },
  Catppuccin: { label: "Catppuccin", palettes: palettes.catppuccin, style: sharedThemeStyle },
  DeepNight: { label: "Deep Night", palettes: palettes["deep-night"], style: sharedThemeStyle },
  Flexoki: { label: "Flexoki", palettes: palettes.flexoki, style: sharedThemeStyle },
  Iskios: { label: "Iskios", palettes: palettes.iskios, style: sharedThemeStyle },
  Neutral: { label: "Neutral", palettes: palettes.neutral, style: sharedThemeStyle },
  One: { label: "One", palettes: palettes.one, style: sharedThemeStyle },
  Outlore: { label: "Outlore", palettes: palettes.outlore, style: outloreThemeStyle },
  Parchment: { label: "Parchment", palettes: palettes.parchment, style: sharedThemeStyle },
  RosePine: { label: "Rosé Pine", palettes: palettes["rose-pine"], style: sharedThemeStyle },
  Tide: { label: "Tide", palettes: palettes.tide, style: sharedThemeStyle },
  TokyoNight: { label: "Tokyo Night", palettes: palettes["tokyo-night"], style: sharedThemeStyle },
} as const satisfies Record<ClassicThemeName, Omit<GalleryTheme, "name">>;

/** The ready-made theme a Realm's theme names. */
export const galleryThemeOf = (name: ClassicThemeName): GalleryTheme => ({ name, ...entries[name] });

/** Every ready-made theme, in the order the gallery shows them: the one the contract lists them in. */
export const themeGallery: ReadonlyArray<GalleryTheme> = ClassicThemeName.literals.map(galleryThemeOf);
