import type { RealmLook, RealmTheme } from "@outlore/contracts";
import type { DerivedTheme } from "../../foundation/deriveTokens";
import type { Palette } from "../../foundation/palettes";
import { paletteNameOf } from "../../foundation/themeRules";
import { themeGallery } from "../../foundation/themes/themeGallery";

/** What the gallery draws for one ready-made theme, and the theme that pressing it chooses. */
export type ThemePreview = {
  readonly colors: Pick<Palette, "accent" | "page" | "surface" | "text">;
  readonly isChosen: boolean;
  readonly label: string;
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
    const { accent, page, surface, text } = derive(theme, look).colors;
    return { colors: { accent, page, surface, text }, isChosen: name === paletteNameOf(chosen), label, theme };
  });
