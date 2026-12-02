import { useEffect } from "react";
import { AppState, Platform } from "react-native";

/** Wakes an active connection when the phone returns to the foreground, a browser tab becomes visible again, or the device regains network connectivity. */
export function useConnectivityWake(wake: (() => void) | null) {
  useEffect(() => {
    if (wake === null) return;
    if (Platform.OS !== "web") {
      const subscription = AppState.addEventListener("change", (state) => {
        if (state === "active") wake();
      });
      return () => subscription.remove();
    }
    if (typeof window === "undefined") return;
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
  }, [wake]);
}
