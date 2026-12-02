/** Subscribes to browser online and tab-visibility events so the client wakes immediately after sleep or offline periods. */
export const subscribeConnectivityWake = (wake: () => void): (() => void) => {
  if (typeof window === "undefined") return () => {};
  const onOnline = () => wake();
  const onVisibility = () => {
    if (typeof document !== "undefined" && document.visibilityState === "visible") wake();
  };
  window.addEventListener("online", onOnline);
  if (typeof document !== "undefined") document.addEventListener("visibilitychange", onVisibility);
  return () => {
    window.removeEventListener("online", onOnline);
    if (typeof document !== "undefined") document.removeEventListener("visibilitychange", onVisibility);
  };
};
