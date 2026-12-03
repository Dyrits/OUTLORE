import { useLayoutEffect, useRef } from "react";

/** Runs `onEnter` each time Quick open turns into the Outpost chooser, before the window is painted again. */
export function useChooserEntry(isChoosingOutpost: boolean, onEnter: () => void) {
  const wasChoosingRef = useRef(isChoosingOutpost);
  useLayoutEffect(() => {
    const isEntry = isChoosingOutpost && !wasChoosingRef.current;
    wasChoosingRef.current = isChoosingOutpost;
    if (isEntry) onEnter();
  });
}
