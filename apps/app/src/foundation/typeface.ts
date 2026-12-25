/** A style entry that may say how large its text is and which typeface draws it. */
type Typed = { readonly fontFamily?: string | undefined; readonly fontSize?: number | undefined };

/**
 * A theme's own typeface on every entry that sizes text and names no typeface, so no screen has to remember it: React
 * Native gives text the system's typeface unless its own style says otherwise. An entry that names one keeps it, as code
 * does its monospace (CHG-1065).
 */
export const withTypeface = <Sheet extends Record<string, object>>(sheet: Sheet, sans: string): Sheet =>
  Object.fromEntries(
    Object.entries(sheet).map(([name, entry]) => {
      const { fontFamily, fontSize } = entry as Typed;
      return [name, fontSize !== undefined && fontFamily === undefined ? { ...entry, fontFamily: sans } : entry];
    }),
  ) as Sheet;
