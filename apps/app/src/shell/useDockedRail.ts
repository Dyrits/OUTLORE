import { useState } from "react";
import { readHidden, rememberHidden } from "./railStorage";

/** The docked rail's hidden state, kept as the owner last left it, with the toggle that remembers the change. */
export function useDockedRail() {
  const [isHidden, setIsHidden] = useState(readHidden);
  const toggle = () => {
    rememberHidden(!isHidden);
    setIsHidden(!isHidden);
  };
  return { isHidden, toggle };
}
