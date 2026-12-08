import { ClassicThemeName, RealmTheme } from "@outlore/contracts";
import { Option, Schema, SchemaGetter } from "effect";
import type { Theme } from "./themeName";

export type { Theme };

/** The seven Classic themes offered in the Workshop, each with a light and a dark look (CHG-0868). */
export const themes = [
  "one",
  "iskios",
  "mono",
  "catppuccin",
  "rose-pine",
  "flexoki",
  "tokyo-night",
] as const satisfies ReadonlyArray<Theme>;

// Fails to compile when a theme is named in `Theme` and missing from the list.
const everyThemeIsListed: Exclude<Theme, (typeof themes)[number]> extends never ? true : never = true;
void everyThemeIsListed;

/** Maps each contract Classic theme name to its local theme slug. */
const slugByClassic = {
  BlackAndWhite: "mono",
  Catppuccin: "catppuccin",
  Flexoki: "flexoki",
  Iskios: "iskios",
  One: "one",
  RosePine: "rose-pine",
  TokyoNight: "tokyo-night",
} as const satisfies Record<ClassicThemeName, Theme>;

/** Maps each local theme slug to its contract Classic theme name. */
const classicBySlug = {
  catppuccin: "Catppuccin",
  flexoki: "Flexoki",
  iskios: "Iskios",
  mono: "BlackAndWhite",
  one: "One",
  "rose-pine": "RosePine",
  "tokyo-night": "TokyoNight",
} as const satisfies Record<Theme, ClassicThemeName>;

/** The display label of each Classic theme. */
export const themeLabels = {
  catppuccin: "Catppuccin",
  flexoki: "Flexoki",
  iskios: "Iskios",
  mono: "Black & white",
  one: "One",
  "rose-pine": "Rosé Pine",
  "tokyo-night": "Tokyo Night",
} as const satisfies Record<Theme, string>;

/** Returns the local theme slug for a contract ClassicThemeName. */
export const themeSlugOf = (name: ClassicThemeName): Theme => slugByClassic[name];

/** Returns the contract ClassicThemeName for a local theme slug. */
export const classicNameOf = (slug: Theme): ClassicThemeName => classicBySlug[slug];

/** Former theme names that now map to One (CHG-0672, CHG-0868). */
const formerNames: Readonly<Record<string, Theme>> = { islands: "one", slate: "one" };

/** The theme a stored value names; anything unknown, or nothing stored, is One. */
export const themeOf = (stored: string | null): Theme => {
  if (stored === null) return "one";
  if (Object.hasOwn(formerNames, stored)) return formerNames[stored] ?? "one";
  return themes.find((theme) => theme === stored) ?? "one";
};

/** The ready-made theme a Realm theme shows. */
export const paletteNameOf = (theme: RealmTheme): ClassicThemeName => theme.name;

// An older build kept a Custom theme on the device; it shows as its base, as migration 0089 does on the host.
const FormerCustomTheme = Schema.Struct({ _tag: Schema.Literal("Custom"), base: ClassicThemeName });
const StoredTheme = Schema.Union([
  RealmTheme,
  FormerCustomTheme.pipe(
    Schema.decodeTo(RealmTheme, {
      decode: SchemaGetter.transform(({ base }) => ({ _tag: "Classic" as const, name: base })),
      encode: SchemaGetter.transform(({ name }) => ({ _tag: "Custom" as const, base: name })),
    }),
  ),
]);
const decodeTheme = Schema.decodeUnknownOption(Schema.fromJsonString(StoredTheme));

/**
 * The theme kept on the device: one record holds the whole theme, Classic or the Custom of an older build, so a single write decides it. The
 * Classic slug beside it is kept for older builds; when it names another palette than the record, an older build chose
 * since, and the slug wins.
 */
export const storedThemeOf = (themeRecord: string | null, slugRecord: string | null): RealmTheme => {
  const classic: RealmTheme = { _tag: "Classic", name: classicNameOf(themeOf(slugRecord)) };
  const stored = themeRecord === null ? Option.none() : decodeTheme(themeRecord);
  if (Option.isNone(stored)) return classic;
  return slugRecord === null || themeSlugOf(paletteNameOf(stored.value)) === themeOf(slugRecord)
    ? stored.value
    : classic;
};
