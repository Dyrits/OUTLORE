import type { RealmLook, RealmTheme } from "@outlore/contracts";
import type { DerivedTheme } from "../../foundation/deriveTokens";
import type { Palette } from "../../foundation/palettes";
import { themeGallery } from "../../foundation/themeGallery";

/** What the gallery draws for one ready-made theme, and the theme that pressing it chooses. */
export type ThemePreview = {
  readonly colors: Pick<Palette, "accent" | "page" | "surface" | "text">;
  readonly isChosen: boolean;
  readonly label: string;
  /** The typeface the theme writes in, which its sample is set in. */
  readonly sans: string;
  readonly theme: RealmTheme;
};

/** The preview of every ready-made theme in a Realm's Look, drawn with the colors `derive` would give the app. */
export const themePreviewsOf = (
  chosen: RealmTheme,
  look: RealmLook,
  derive: (theme: RealmTheme, look: RealmLook) => DerivedTheme,
): ReadonlyArray<ThemePreview> =>
  themeGallery.map(({ label, name }) => {
    const theme: RealmTheme = { _tag: "Classic", name };
    const { colors, style } = derive(theme, look);
    const { accent, page, surface, text } = colors;
    const sans = style.fonts.sans;
    return { colors: { accent, page, surface, text }, isChosen: name === chosen.name, label, sans, theme };
  });
