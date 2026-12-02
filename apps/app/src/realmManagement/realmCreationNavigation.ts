import { createContext, createElement, type ReactNode, useContext, useState } from "react";
import { resetHeldCreation } from "./heldCreation";

type RealmCreationWindow = {
  readonly close: () => void;
  readonly isCreating: boolean;
  readonly open: () => void;
};

const RealmCreationNavigation = createContext<RealmCreationWindow>({
  close: () => {},
  isCreating: false,
  open: () => {},
});

/** Keeps whether the Create Realm dialog is open above every screen, so a host switch does not close it. */
export function RealmCreationProvider({ children }: { children: ReactNode }) {
  const [isCreating, setCreating] = useState(false);
  const value = {
    close: () => setCreating(false),
    isCreating,
    open: () => {
      resetHeldCreation();
      setCreating(true);
    },
  };
  return createElement(RealmCreationNavigation.Provider, { value }, children);
}

/** Opens and closes the window's Create Realm dialog. */
export const useRealmCreation = () => useContext(RealmCreationNavigation);
