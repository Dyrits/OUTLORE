import type { RealmLook, RealmTheme } from "@outlore/contracts";
import type { ReactNode } from "react";
import { ThemeProvider } from "../foundation/theme";
import { useRealms } from "./realmContext";

/** Props for RealmThemeBridge, with optional device-fallback overrides for isolated tests. */
export type RealmThemeBridgeProps = {
  readonly children?: ReactNode;
  readonly initialLook?: RealmLook;
  readonly initialTheme?: RealmTheme;
};

/** Feeds the app's single ThemeProvider from the active Realm, falling back to the device theme until a Realm card is known. */
export function RealmThemeBridge({ children, initialLook, initialTheme }: RealmThemeBridgeProps) {
  const { activeRealm, hasActiveRealmCard, updateActiveLook, updateActiveTheme } = useRealms();
  const controlled = hasActiveRealmCard
    ? {
        look: activeRealm.look,
        onLookChange: updateActiveLook,
        onThemeChange: updateActiveTheme,
        realmTheme: activeRealm.theme,
      }
    : {};
  const initial = {
    ...(initialLook !== undefined ? { initialLook } : {}),
    ...(initialTheme !== undefined ? { initialTheme } : {}),
  };
  return (
    <ThemeProvider {...initial} {...controlled}>
      {children}
    </ThemeProvider>
  );
}
