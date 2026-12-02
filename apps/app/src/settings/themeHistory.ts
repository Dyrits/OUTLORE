import type { RealmTheme } from "@outlore/contracts";

// Per-(host, Realm) theme Undo stacks so undoing in one Realm never writes another Realm's theme (CHG-0881).

/** Map of `(hostId/realmId)` keys to their Undo theme stacks. */
export type ThemeHistoryByRealm = Readonly<Record<string, ReadonlyArray<RealmTheme>>>;

const defaultLimit = 40;

const stackOf = (histories: ThemeHistoryByRealm, realmKey: string): ReadonlyArray<RealmTheme> =>
  Object.hasOwn(histories, realmKey) ? (histories[realmKey] ?? []) : [];

/** Reports whether the active Realm has at least one earlier theme to restore. */
export const hasThemeHistory = (histories: ThemeHistoryByRealm, realmKey: string): boolean =>
  stackOf(histories, realmKey).length > 0;

/** Records `previousTheme` onto `realmKey`'s Undo stack, capping it at `limit` entries. */
export function pushThemeHistory(
  histories: ThemeHistoryByRealm,
  realmKey: string,
  previousTheme: RealmTheme,
  limit = defaultLimit,
): ThemeHistoryByRealm {
  const existing = stackOf(histories, realmKey);
  const keepCount = Math.max(0, limit - 1);
  const trimmed = keepCount === 0 ? [] : existing.slice(-keepCount);
  return { ...histories, [realmKey]: [...trimmed, previousTheme] };
}

/** Pops the latest earlier theme for `realmKey`, leaving every other Realm's Undo stack untouched. */
export function popThemeHistory(
  histories: ThemeHistoryByRealm,
  realmKey: string,
): { readonly histories: ThemeHistoryByRealm; readonly theme: RealmTheme | null } {
  const existing = stackOf(histories, realmKey);
  const previous = existing[existing.length - 1];
  if (previous === undefined) return { histories, theme: null };
  return {
    histories: { ...histories, [realmKey]: existing.slice(0, -1) },
    theme: previous,
  };
}
