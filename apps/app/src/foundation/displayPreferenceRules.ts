/** The sizes the owner may set text in, the middle one being the design's own. */
export const textSizes = ["small", "default", "large"] as const;
/** One of the sizes text may be set in. */
export type TextSize = (typeof textSizes)[number];

/** How much room the rows of lists take. */
export const densities = ["comfortable", "compact"] as const;
/** How close the rows of lists are drawn. */
export type Density = (typeof densities)[number];

/** The size a stored value names; anything unknown, or nothing stored, is the design's own. */
export const textSizeOf = (stored: string | null): TextSize => textSizes.find((size) => size === stored) ?? "default";

/** The density a stored value names; anything unknown, or nothing stored, is comfortable. */
export const densityOf = (stored: string | null): Density =>
  densities.find((density) => density === stored) ?? "comfortable";

/** What a size multiplies the design's type by. */
export const textScales = { default: 1, large: 1.14, small: 0.92 } as const satisfies Record<TextSize, number>;

const typeKeys = new Set(["fontSize", "lineHeight"]);

/** A style with its type and line height multiplied, each to a whole number so that lines stay sharp. */
export const scaledText = <T extends object>(style: T, scale: number): T => ({
  ...style,
  ...Object.fromEntries(
    Object.entries(style).flatMap(([key, value]) =>
      typeKeys.has(key) && typeof value === "number" ? [[key, Math.round(value * scale)]] : [],
    ),
  ),
});
