/** The maximum length of a Realm's name, as the contract's RealmName holds. */
export const realmNameLimit = 80;

/** Why a text cannot name a Realm, or null when it can. */
export const realmNameProblemOf = (name: string): string | null => {
  if (name.trim() === "") return "Name the Realm first.";
  if (name.trim().length > realmNameLimit) return `A Realm's name is at most ${realmNameLimit} characters.`;
  return null;
};
