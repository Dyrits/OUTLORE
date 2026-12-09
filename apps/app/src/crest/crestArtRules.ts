import type { Palette } from "../foundation/palettes";

// What the Crest view decides before it draws (decision record 0035): which art a number names, the initial drawn when the
// app holds none, and the image address the web draws the art from.

/** The cleaned SVG of the Crest with this number, or null when the set the app holds has none by that number. */
export function crestArtOf(number: number, art: Readonly<Record<number, string>>): string | null {
  return Object.hasOwn(art, number) ? (art[number] ?? null) : null;
}

/** The letter drawn for a Realm whose Crest the app does not hold: the first character of its name, in capitals. */
export function crestInitialOf(name: string): string {
  // `Array.from` splits by code point, so a character outside the basic plane stays whole.
  const [first] = Array.from(name.trim());
  return first === undefined ? "?" : first.toLocaleUpperCase();
}

/** The data address of a Crest's SVG, which the web draws as an image so the ids of one Crest never meet another's. */
export function crestDataAddressOf(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/** The ring around a Crest: neutral so that a dark Crest stays visible, and the readable accent on the Realm in use. */
export function crestRingColorsOf(colors: Palette): { readonly active: string; readonly neutral: string } {
  return { active: colors.accentText, neutral: colors.edge };
}
