import { join } from "node:path";
import type { AccountId, HarnessInfo, KeyProviderName } from "@outlore/contracts";
import { Effect, Layer, Redacted } from "effect";
import { AccountsRoot, HeldAccountKeys } from "../../src/accounts/index.ts";
import { Harness } from "../../src/core/index.ts";
import { fakeHarnessLayer, type fakeHarnessToolsLayer } from "../../src/harness/index.ts";
import { serviceLayer } from "../../src/index.ts";
import { call, temporary } from "./service.ts";
import { fakeCustody } from "./vault.ts";

// The world the API key account tests share (provider-accounts): a service with a fake Vault holder and the helpers that add and find key accounts.

export const inWorld = <A, E, R>(
  body: (custody: ReturnType<typeof fakeCustody>) => Effect.Effect<A, E, R>,
  options: {
    readonly custody?: ReturnType<typeof fakeCustody>;
    readonly harness?: Layer.Layer<Harness>;
    readonly harnessTools?: ReturnType<typeof fakeHarnessToolsLayer>;
  } = {},
) =>
  Effect.gen(function* () {
    const directory = temporary("outlore-keyaccounts-");
    const custody = options.custody ?? fakeCustody();
    const layer = serviceLayer({
      filename: join(directory, "store.sqlite"),
      harness: options.harness ?? fakeHarnessLayer("10 millis"),
      ...(options.harnessTools === undefined ? {} : { harnessTools: options.harnessTools }),
      homeFolder: directory,
      keyCustodies: [custody],
      scratchRoot: join(directory, "missions"),
    });
    return yield* body(custody).pipe(Effect.provide(layer));
  });

/** The fake harness with its Vault-folder denial and plan-limit reads changed; the rest is the scripted fake. */
export const withHarnessAnswers = (answers: {
  readonly readPlanLimits?: Harness["Service"]["readPlanLimits"];
  readonly readVaultDenial?: NonNullable<Harness["Service"]["readVaultDenial"]>;
}) =>
  Layer.effect(
    Harness,
    Effect.gen(function* () {
      const fake = yield* Harness;
      return Harness.of({ ...fake, ...answers });
    }),
  ).pipe(Layer.provide(fakeHarnessLayer("10 millis")));

/** Adds a key account and gives its id and the folder its key environment is held under. */
export const addKeyAccount = (provider: KeyProviderName, label: string, key: string, models?: ReadonlyArray<string>) =>
  Effect.gen(function* () {
    const added = yield* call({
      _tag: "AddKeyAccount",
      key: Redacted.make(key),
      label,
      ...(models === undefined ? {} : { models }),
      provider,
    });
    const id = claudeAccountOf(added.harnesses, label)?.id;
    if (id === null || id === undefined) return yield* Effect.die("the account was added");
    return { directory: join(yield* AccountsRoot, id), id, listed: added };
  });

export const claudeOf = (harnesses: ReadonlyArray<HarnessInfo>) =>
  harnesses.find((harness) => harness.name === "claude");

export const claudeAccountOf = (harnesses: ReadonlyArray<HarnessInfo>, label: string) =>
  claudeOf(harnesses)?.accounts.find((candidate) => candidate.label === label);

/** A key holder no harness's sandbox can read, so the Vault stores a key under any harness report. */
export const protectedCustody = () => fakeCustody("keyFile", false);

/** Starts a quest on a key account, on a model its provider serves. */
export const startOn = (accountId: AccountId, text: string) =>
  call({
    _tag: "StartMission",
    accountId,
    effort: "low",
    harness: "claude",
    model: "glm-5.4",
    requestId: crypto.randomUUID(),
    text,
    workspacePath: null,
  });

/** What a turn on the key account launches with, from the keys the running service holds. */
export const readHeldKey = (accountId: string) => Effect.map(HeldAccountKeys, (keys) => keys.launchOf(accountId));

/** Drops the account's held key, as a start of the host would leave it. */
export const dropHeldKey = (accountId: string) => Effect.map(HeldAccountKeys, (keys) => keys.drop(accountId));
