/** The narrowest a theme's cell may be before the gallery takes a column less. */
const cellWidth = 112;

/** How many themes stand in one row of a gallery this wide: two to five, and five until it is measured. */
export const themeColumnsOf = (width: number | null): number =>
  width === null ? 5 : Math.min(5, Math.max(2, Math.floor(width / cellWidth)));
