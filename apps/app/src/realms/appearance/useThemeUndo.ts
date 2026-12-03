import type { RealmTheme } from "@outlore/contracts";
import { useState } from "react";
import { hasThemeHistory, popThemeHistory, pushThemeHistory, type ThemeHistoryByRealm } from "./themeHistory";

/** The Custom editor's Undo for the theme under one key: each change is remembered, and an undo applies the one before. */
export function useThemeUndo(key: string, theme: RealmTheme, apply: (next: RealmTheme) => void) {
  const [histories, setHistories] = useState<ThemeHistoryByRealm>({});
  return {
    canUndo: hasThemeHistory(histories, key),
    changeTheme: (next: RealmTheme) => {
      setHistories((previous) => pushThemeHistory(previous, key, theme));
      apply(next);
    },
    undo: () => {
      const popped = popThemeHistory(histories, key);
      if (popped.theme === null) return;
      setHistories(popped.histories);
      apply(popped.theme);
    },
  };
}
