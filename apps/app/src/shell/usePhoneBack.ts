import type { Dispatch } from "react";
import { useCallback, useEffect, useRef } from "react";
import { BackHandler } from "react-native";
import type { Location, NavigationEvent } from "./location";
import { phoneBackOf, type QuestOutpost } from "./phoneShell";
import type { DetailsToggle } from "./topBar";

/** What the phone's Back button acts on: the narrow window's screens and the layers over them. */
export type PhoneBackState = {
  /** Puts Quick open's sheet away, with the refusal it shows. */
  readonly closeQuickOpen: () => void;
  readonly details: DetailsToggle | null;
  readonly dispatch: Dispatch<NavigationEvent>;
  /** Whether Quick open's sheet shows. */
  readonly isQuickOpen: boolean;
  readonly location: Location;
  /** The open quest's Outpost, or null while none is open or the listing has not named it. */
  readonly outpost: QuestOutpost | null;
  readonly showsDetails: boolean;
};

/**
 * Answers the phone's Back button: it closes what covers the content and goes to the screen before, leaving the app
 * only from the Inbox. The same step is returned, for a Back button drawn on screen.
 */
export function usePhoneBack(state: PhoneBackState) {
  const backRef = useRef(state);
  backRef.current = state;
  const goBack = useCallback(() => {
    const current = backRef.current;
    const back = phoneBackOf(current.location, current.showsDetails, current.outpost, current.isQuickOpen);
    if (back === null) return false;
    if (back.type === "closeSheet") current.closeQuickOpen();
    else if (back.type === "closeDetails") current.details?.onToggle();
    else current.dispatch(back);
    return true;
  }, []);
  useEffect(() => {
    const subscription = BackHandler.addEventListener("hardwareBackPress", goBack);
    return () => subscription.remove();
  }, [goBack]);
  return goBack;
}
