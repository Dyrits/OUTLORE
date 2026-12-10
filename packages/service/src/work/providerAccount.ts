import { join } from "node:path";
import type { HarnessName } from "@outlore/contracts";
import { Effect } from "effect";
import { SqlClient } from "effect/sql";
import { harnessLabels } from "../harness/index.ts";
import { readStoredHostName } from "../remote/index.ts";
import type { Vault } from "../vault/index.ts";
import { isKeyAccount, loadAccountKeys, readAccount } from "./accountKeys.ts";
import { HeldAccountKeys } from "./heldAccountKeys.ts";

// Which provider account a thread runs on, what the owner reads it as, and what it launches with (provider-accounts).

/** A provider account: a harness with an added account's id, or null for its own sign-in on this computer. */
export type AccountRef = {
  readonly accountId: string | null;
  readonly harness: HarnessName;
};

/** The account a thread runs on, or null when it no longer exists. */
export const readThreadAccount = Effect.fnUntraced(function* (threadId: string) {
  const sql = yield* SqlClient.SqlClient;
  const [row] = yield* sql<{ accountId: string | null; harness: HarnessName }>`
      SELECT harness, account_id AS accountId FROM threads WHERE id = ${threadId}`;
  return row === undefined ? null : ({ accountId: row.accountId, harness: row.harness } satisfies AccountRef);
});

/** What one harness's own sign-in on this computer is called: the owner's name for it, else the host's name. */
export const readOwnAccountName = Effect.fnUntraced(function* (harness: string) {
  const sql = yield* SqlClient.SqlClient;
  const [row] = yield* sql<{ label: string }>`SELECT label FROM own_account_labels WHERE harness = ${harness}`;
  return row?.label ?? (yield* readStoredHostName);
});

/** The name the owner gave an added account, or null when the account was removed. */
export const readAddedAccountName = Effect.fnUntraced(function* (accountId: string) {
  const sql = yield* SqlClient.SqlClient;
  const [row] = yield* sql<{ label: string }>`SELECT label FROM accounts WHERE id = ${accountId}`;
  return row?.label ?? null;
});

/** An account's own name, for example "Work", or the harness's own sign-in's. */
export const readAccountName = Effect.fnUntraced(function* (ref: AccountRef) {
  if (ref.accountId === null) return yield* readOwnAccountName(ref.harness);
  return (yield* readAddedAccountName(ref.accountId)) ?? "Removed account";
});

/** An account's name under its harness, for example "Claude Code · Work" or "Claude Code · Studio". */
export const readAccountLabel = (ref: AccountRef) =>
  Effect.map(readAccountName(ref), (name) => `${harnessLabels[ref.harness]} · ${name}`);

/** An added account's folder. */
export const accountFolderOf = (accountsRoot: string, accountId: string) => join(accountsRoot, accountId);

/** The config directory of an account's sign-in: the added account's folder, or null for the harness's own. */
export const configDirectoryOf = (accountsRoot: string, accountId: string | null) =>
  accountId === null ? null : accountFolderOf(accountsRoot, accountId);

/**
 * What a turn on the account launches with, and why it cannot launch, or null. A key account's key is read from the
 * Vault when it is not held, and without it nothing may launch: Claude Code would sign in with the computer's own
 * account instead.
 */
export const readAccountLaunch = Effect.fnUntraced(function* (
  vault: Vault["Service"],
  accountsRoot: string,
  accountId: string | null,
) {
  const configDirectory = configDirectoryOf(accountsRoot, accountId);
  if (accountId === null || !(yield* isKeyAccount(accountId)))
    return { configDirectory, keyAccount: null, problem: null };
  const row = yield* readAccount(accountId);
  yield* loadAccountKeys(vault, [row]);
  const keyAccount = (yield* HeldAccountKeys).launchOf(accountId);
  const problem =
    keyAccount === null
      ? `The API key of "${row.label}" cannot be read from the Vault, which may be locked or may have lost it. Unlock the Vault or replace the key, then try again.`
      : null;
  return { configDirectory, keyAccount, problem };
});
