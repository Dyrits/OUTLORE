import type { ReactNode } from "react";
import { SurfaceShown, useIsSurfaceShown } from "../foundation/shellContext";

/** Tells what is beneath whether it is on screen: only where it and everything around it is shown. */
export function ShownScope({ children, isShown }: { children: ReactNode; isShown: boolean }) {
  const isAroundShown = useIsSurfaceShown();
  return <SurfaceShown.Provider value={isAroundShown && isShown}>{children}</SurfaceShown.Provider>;
}
