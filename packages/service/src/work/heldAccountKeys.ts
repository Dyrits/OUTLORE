import { Context, Layer } from "effect";
import type { KeyAccountLaunch } from "../core/index.ts";

// The environments of the API key accounts whose keys were read from the Vault (provider-accounts). The key itself lives
// only in the Vault; a launch cannot wait on it, so the service reads it once per start or change and holds it in memory.

/** The key environments one running service holds. */
export interface HeldKeys {
  readonly drop: (accountId: string) => void;
  readonly hold: (accountId: string, environment: KeyAccountLaunch["environment"]) => void;
  /** What a turn on the account launches with, or null while no key is held for it. */
  readonly launchOf: (accountId: string) => KeyAccountLaunch | null;
  /** Counts a replaced key, so a process started with the old one restarts. */
  readonly noteReplaced: (accountId: string) => void;
}

/** An empty store of held keys. */
const makeHeldKeys = (): HeldKeys => {
  const environments = new Map<string, KeyAccountLaunch["environment"]>();
  // How many times each account's key was replaced: no key or digest of one is kept to tell.
  const versions = new Map<string, number>();
  return {
    drop: (accountId) => {
      environments.delete(accountId);
    },
    hold: (accountId, environment) => {
      environments.set(accountId, environment);
    },
    launchOf: (accountId) => {
      const readCurrent = (): KeyAccountLaunch | null => {
        const environment = environments.get(accountId);
        return environment === undefined ? null : { environment, readCurrent, version: versions.get(accountId) ?? 0 };
      };
      return readCurrent();
    },
    noteReplaced: (accountId) => {
      versions.set(accountId, (versions.get(accountId) ?? 0) + 1);
    },
  };
};

/** The held keys of the running service. */
export class HeldAccountKeys extends Context.Service<HeldAccountKeys, HeldKeys>()("outlore/HeldAccountKeys") {}

/** One store of held keys for the service built with it. */
export const heldAccountKeysLayer = Layer.sync(HeldAccountKeys, makeHeldKeys);
