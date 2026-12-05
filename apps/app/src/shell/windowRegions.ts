// Electron drags the window by a region marked this way; react-native-web passes the property to the page. They live
// apart from the top bar so the column host can mark its own controls without importing the bar.

/** Marks a region that drags the window. */
export const dragRegion = { WebkitAppRegion: "drag" } as object;
/** Marks a region inside a drag region that is pressed instead. */
export const noDragRegion = { WebkitAppRegion: "no-drag" } as object;
