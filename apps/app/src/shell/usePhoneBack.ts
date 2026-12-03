import type { Dispatch } from "react";
import { useEffect, useRef } from "react";
import { BackHandler } from "react-native";
import type { Location, NavigationEvent } from "./location";
import type { ChoiceKind, PhoneSelection } from "./phoneSelection";
import { phoneBackOf } from "./phoneShell";
import type { DetailsToggle } from "./topBar";

/** What the phone's Back button acts on: the narrow window's screens and the layers over them. */
export type PhoneBackState = {
  /** The chooser the bar holds open, if any. */
  readonly chooser: ChoiceKind | null;
  /** Puts Quick open's sheet away, with the refusal it shows. */
  readonly closeQuickOpen: () => void;
  /** Puts the pane sheet away. */
  readonly closeSheet: () => void;
  readonly details: DetailsToggle | null;
  readonly dispatch: Dispatch<NavigationEvent>;
  /** Whether Quick open's sheet shows. */
  readonly isQuickOpen: boolean;
  /** Whether the pane sheet shows. */
  readonly isSheetOpen: boolean;
  readonly location: Location;
  readonly selection: PhoneSelection;
  readonly setChooser: (chooser: ChoiceKind | null) => void;
  readonly showsDetails: boolean;
};

/**
 * Answers the phone's Back button: it closes what covers the content and goes to the screen before, leaving the app
 * only from the Chronicle.
 */
export function usePhoneBack(state: PhoneBackState) {
  const backRef = useRef(state);
  backRef.current = state;
  useEffect(() => {
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      const current = backRef.current;
      const back = phoneBackOf(
        current.location,
        current.showsDetails,
        current.selection.outpost,
        current.chooser !== null,
        current.isQuickOpen || current.isSheetOpen,
      );
      if (back === null) return false;
      if (back.type === "closeChooser") current.setChooser(null);
      else if (back.type === "closeSheet") {
        if (current.isQuickOpen) current.closeQuickOpen();
        else current.closeSheet();
      } else if (back.type === "closeDetails") current.details?.onToggle();
      else current.dispatch(back);
      return true;
    });
    return () => subscription.remove();
  }, []);
}
