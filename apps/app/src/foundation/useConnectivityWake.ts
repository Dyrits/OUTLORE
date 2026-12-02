import { useEffect } from "react";
import { subscribeConnectivityWake } from "./native/connectivityWake";

/** Wakes an active connection when the phone returns to the foreground, a browser tab becomes visible again, or the device regains network connectivity. */
export function useConnectivityWake(wake: (() => void) | null) {
  useEffect(() => {
    if (wake === null) return;
    return subscribeConnectivityWake(wake);
  }, [wake]);
}
