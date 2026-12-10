import type { HarnessName } from "@outlore/contracts";
import { Effect } from "effect";
import { SqlClient } from "effect/sql";
import { harnessLabels } from "../harness/index.ts";
import { storedHostNameOf } from "../remote/index.ts";
import { accountFolderOf } from "./accountKeys.ts";
import type { HeldKeys } from "./heldAccountKeys.ts";

// Which provider account a thread runs on, what the owner reads it as, and what it launches with (provider-accounts).

/** A provider account: a harness with an added account's id, or null for its own sign-in on this computer. */
export type AccountRef = {
  readonly accountId: string | null;
  readonly harness: HarnessName;
};

/** What one harness's own sign-in on this computer is called: the owner's name for it, else the host's name. */
export const ownAccountNameOf = Effect.fnUntraced(function* (harness: string) {
  const sql = yield* SqlClient.SqlClient;
  const [row] = yield* sql<{ label: string }>`SELECT label FROM own_account_labels WHERE harness = ${harness}`;
  return row?.label ?? (yield* storedHostNameOf);
});

/** The label the owner gave an added account, or null when the account was removed. */
export const addedAccountLabelOf = Effect.fnUntraced(function* (accountId: string) {
  const sql = yield* SqlClient.SqlClient;
  const [row] = yield* sql<{ label: string }>`SELECT label FROM accounts WHERE id = ${accountId}`;
  return row?.label ?? null;
});

/** What stands for the name of an added account that is no longer in Outlore. */
export const removedAccountName = "Removed account";

/** An account's own name, for example "Work", or the harness's own sign-in's. */
export const accountNameOf = Effect.fnUntraced(function* (ref: AccountRef) {
  if (ref.accountId === null) return yield* ownAccountNameOf(ref.harness);
  return (yield* addedAccountLabelOf(ref.accountId)) ?? removedAccountName;
});

/** An account's name under its harness, for example "Claude Code · Work" or "Claude Code · Studio". */
export const accountLabelOf = (ref: AccountRef) =>
  Effect.map(accountNameOf(ref), (name) => `${harnessLabels[ref.harness]} · ${name}`);

/** The config directory of an account's sign-in: the added account's folder, or null for the harness's own. */
export const configDirectoryOf = (accountsRoot: string, accountId: string | null) =>
  accountId === null ? null : accountFolderOf(accountsRoot, accountId);

/** What a turn on the account launches with: its folder, and its key's environment when it is a key account whose key is held. */
export const accountLaunchOf = (accountsRoot: string, heldKeys: HeldKeys, accountId: string | null) => ({
  configDirectory: configDirectoryOf(accountsRoot, accountId),
  keyAccount: accountId === null ? null : heldKeys.launchOf(accountId),
});
