/** What a return to the app is heard from: the window, which is focused again when the owner comes back to it. */
export interface ReturningWindow {
  on(event: "focus", listener: () => void): unknown;
}

/** Looks for a newer release when the owner returns to the window, if the last look is old enough. */
export const checkOnReturn = (window: ReturningWindow, updates: { readonly checkIfDue: () => void }) => {
  window.on("focus", () => updates.checkIfDue());
};
