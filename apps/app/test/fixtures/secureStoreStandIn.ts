// A stand-in for expo-secure-store, which the tests' configuration puts in its place: it keeps entries in memory,
// accepts only the keys the real store accepts, and can be told to refuse writes.

/** What a test puts in the store, reads from it, and makes it refuse. */
export const secureStoreStandIn = { entries: new Map<string, string>(), isRefusingWrites: false };

const checkKey = (key: string) => {
  if (!/^[\w.-]+$/.test(key)) throw new Error("Invalid key provided to SecureStore.");
};

export const getItem = (key: string): string | null => {
  checkKey(key);
  return secureStoreStandIn.entries.get(key) ?? null;
};

export const setItem = (key: string, value: string): void => {
  checkKey(key);
  if (secureStoreStandIn.isRefusingWrites) throw new Error("Could not write to SecureStore.");
  secureStoreStandIn.entries.set(key, value);
};

export const deleteItemAsync = async (key: string): Promise<void> => {
  checkKey(key);
  secureStoreStandIn.entries.delete(key);
};
