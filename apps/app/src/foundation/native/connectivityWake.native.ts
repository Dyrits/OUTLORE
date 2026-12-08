import { addNetworkStateListener } from "expo-network";
import { AppState } from "react-native";

/** Subscribes to native foreground and network-recovery events so the client wakes immediately after sleep or signal loss. */
export const subscribeConnectivityWake = (wake: () => void): (() => void) => {
  const appStateSubscription = AppState.addEventListener("change", (state) => {
    if (state === "active") wake();
  });
  const networkSubscription = addNetworkStateListener(({ isConnected, isInternetReachable }) => {
    if (isConnected === true && isInternetReachable !== false) wake();
  });
  return () => {
    appStateSubscription.remove();
    networkSubscription.remove();
  };
};

/** The phone app holds no watch link (realm-workspaces, Batch 5), so nothing follows whether it is hidden. */
export const subscribeWindowHidden =
  (_onChange: (isHidden: boolean) => void): (() => void) =>
  () => {};
