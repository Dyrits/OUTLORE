// Which kind of screen the app draws on, and what that screen can do. Callers ask for the capability they need rather
// than reading the platform, so the rule for each kind is written once.

/** The desktop window, a plain browser, the phone app, or a render with no page at all. */
export type ScreenKind = "browser" | "desktop" | "phone" | "static";

/** The kind of screen, from the platform and the page: the phone has a `window` too, so the platform decides first. */
export const screenKindOf = (host: { readonly os: string; readonly page: object | undefined }): ScreenKind => {
  if (host.os !== "web") return "phone";
  if (host.page === undefined) return "static";
  return "outlore" in host.page && host.page.outlore !== undefined ? "desktop" : "browser";
};

/** Whether the screen can draw a terminal; the phone app has no shell surface yet (conversation-terminal). */
export const hasTerminalSurface = (kind: ScreenKind) => kind === "browser" || kind === "desktop";

/** Whether the screen has no local service of its own and only uses a paired host. */
export const usesPairedHostOnly = (kind: ScreenKind) => kind === "browser" || kind === "phone";

/** What the screen calls the device it runs on. */
export const deviceNounOf = (kind: ScreenKind): "browser" | "computer" | "phone" =>
  kind === "phone" || kind === "browser" ? kind : "computer";
