import { mkdirSync, symlinkSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "@effect/vitest";
import { type AccountId, keyProviders } from "@outlore/contracts";
import { Effect, Redacted } from "effect";
import { withClaude } from "../fixtures/claude.ts";
import { dropHeldKey } from "../fixtures/keyAccounts.ts";
import { call, read, sendTo, settle } from "../fixtures/service.ts";
import { idleWith, linkedFolders, linkInPlace, openQuestionOf } from "../fixtures/standIns.ts";
import { type FakeCustody, fakeCustody } from "../fixtures/vault.ts";

// API key accounts on Claude Code (provider-accounts, ADR 0029): a turn on a key account runs with the key the Vault
// holds, only ever with it, and a replaced key reaches the next turn.

/** A key holder no harness's sandbox can read, so the Vault stores a key under any harness report. */
const protectedCustody = (): FakeCustody => fakeCustody("keyFile", false);

/** Adds a Z.ai key account holding `key` and gives its id. */
const addZai = (key: string) =>
  Effect.gen(function* () {
    const added = yield* call({ _tag: "AddKeyAccount", key: Redacted.make(key), label: "Z.ai plan", provider: "zai" });
    const id = added.harnesses
      .find((harness) => harness.name === "claude")
      ?.accounts.find((account) => account.label === "Z.ai plan")?.id as AccountId;
    return { id };
  });

const startOn = (accountId: AccountId, text: string) =>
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

describe("a turn on an API key account", () => {
  it.live("reads the key from the Vault after a restart, points Claude Code at the vendor and bills the key", () => {
    process.env.STAND_IN_COST = "1";
    process.env.STAND_IN_API_KEY_SOURCE = "none";
    const { layer, starts } = withClaude({ keyCustodies: [protectedCustody()] });
    return Effect.gen(function* () {
      const { id } = yield* addZai("zai-key-one");
      // A start of the host holds no key environment yet: the turn's start reads the key from the Vault.
      yield* dropHeldKey(id);
      const started = yield* startOn(id, "Hello");
      const detail = yield* settle(started.missionId, idleWith(1));
      expect(starts()).toHaveLength(1);
      expect(starts()[0]).toMatchObject({ baseUrl: keyProviders.zai.baseUrl, token: "zai-key-one" });
      // Claude Code's init reports `none` for a token: the connection says ApiKey, so the cost is the money spent.
      expect(detail.mission.budget.spent.cost).toBeCloseTo(0.01, 6);
      expect(detail.mission.budget.spent.tokens).toBe(0);
    }).pipe(Effect.provide(layer));
  });

  it.live("never lets the host's own ANTHROPIC_BASE_URL reach Claude Code beside an Anthropic key", () => {
    process.env.ANTHROPIC_BASE_URL = "https://proxy.example.test";
    const { layer, starts } = withClaude({ keyCustodies: [protectedCustody()] });
    return Effect.gen(function* () {
      const added = yield* call({
        _tag: "AddKeyAccount",
        key: Redacted.make("sk-ant-one"),
        label: "Anthropic plan",
        provider: "anthropic",
      });
      const id = added.harnesses
        .find((harness) => harness.name === "claude")
        ?.accounts.find((account) => account.label === "Anthropic plan")?.id as AccountId;
      const started = yield* call({
        _tag: "StartMission",
        accountId: id,
        effort: "low",
        harness: "claude",
        model: "claude-sonnet-5-5",
        requestId: crypto.randomUUID(),
        text: "Hello",
        workspacePath: null,
      });
      yield* settle(started.missionId, idleWith(1));
      expect(starts()[0]).toMatchObject({ baseUrl: null });
    }).pipe(Effect.provide(layer));
  });

  it.live("leaves the host's own ANTHROPIC_BASE_URL to a sign-in account, which holds no key", () => {
    process.env.ANTHROPIC_BASE_URL = "https://proxy.example.test";
    const { layer, starts } = withClaude({});
    return Effect.gen(function* () {
      const started = yield* call({
        _tag: "StartMission",
        accountId: null,
        effort: "low",
        harness: "claude",
        model: "default",
        requestId: crypto.randomUUID(),
        text: "Hello",
        workspacePath: null,
      });
      yield* settle(started.missionId, idleWith(1));
      expect(starts()[0]).toMatchObject({ baseUrl: "https://proxy.example.test" });
    }).pipe(Effect.provide(layer));
  });

  it.live("restarts Claude Code with the new key after the key is replaced", () => {
    const { layer, starts } = withClaude({ keyCustodies: [protectedCustody()] });
    return Effect.gen(function* () {
      const { id } = yield* addZai("old-key");
      const started = yield* startOn(id, "One");
      yield* settle(started.missionId, idleWith(1));
      yield* call({ _tag: "ReplaceAccountKey", accountId: id, key: Redacted.make("new-key") });
      yield* sendTo(started.threadId, "Two");
      yield* settle(started.missionId, idleWith(2));
      expect(starts().map((start) => start.token)).toEqual(["old-key", "new-key"]);
    }).pipe(Effect.provide(layer));
  });

  const withLinkedScratch = () => {
    const claude = withClaude({ keyCustodies: [protectedCustody()] });
    const { elsewhere } = linkedFolders();
    const target = join(elsewhere, "missions");
    mkdirSync(target);
    symlinkSync(target, join(claude.directory, "missions"));
    return { ...claude, elsewhere, target };
  };

  it.live("launches with the replacement key when the key is replaced while waiting on folder approval", () => {
    const { layer, starts } = withLinkedScratch();
    return Effect.gen(function* () {
      const { id } = yield* addZai("old-key");
      const started = yield* startOn(id, "One");
      const question = yield* openQuestionOf();
      expect(starts()).toEqual([]);
      yield* call({ _tag: "ReplaceAccountKey", accountId: id, key: Redacted.make("new-key") });
      yield* call({ _tag: "AnswerQuestion", answer: "Allow", message: null, questionId: question.id });
      yield* settle(started.missionId, idleWith(1));
      expect(starts().map((start) => start.token)).toEqual(["new-key"]);
      // The pool recorded the new key's version on the launched process, so the next turn reuses it.
      yield* sendTo(started.threadId, "Two");
      yield* settle(started.missionId, idleWith(2));
      expect(starts()).toHaveLength(1);
    }).pipe(Effect.provide(layer));
  });

  it.live("restarts in the new folder when the scratch link is retargeted while waiting on folder approval", () => {
    const { directory, elsewhere, layer, starts, target } = withLinkedScratch();
    const moved = join(elsewhere, "moved");
    mkdirSync(moved);
    return Effect.gen(function* () {
      const { id } = yield* addZai("old-key");
      const started = yield* startOn(id, "One");
      const firstQuestion = yield* openQuestionOf();
      linkInPlace(join(directory, "missions"), moved);
      mkdirSync(join(moved, started.missionId), { recursive: true });
      yield* call({ _tag: "ReplaceAccountKey", accountId: id, key: Redacted.make("new-key") });
      yield* call({ _tag: "AnswerQuestion", answer: "Allow", message: null, questionId: firstQuestion.id });
      yield* settle(started.missionId, idleWith(1));
      expect(starts()).toMatchObject([{ cwd: join(target, started.missionId), token: "new-key" }]);
      yield* sendTo(started.threadId, "Two");
      const secondQuestion = yield* openQuestionOf();
      yield* call({ _tag: "AnswerQuestion", answer: "Allow", message: null, questionId: secondQuestion.id });
      yield* settle(started.missionId, idleWith(2));
      expect(starts()).toMatchObject([
        { cwd: join(target, started.missionId), token: "new-key" },
        { cwd: join(moved, started.missionId), token: "new-key" },
      ]);
    }).pipe(Effect.provide(layer));
  });

  it.live("starts no Claude Code when the held key is dropped while waiting on folder approval", () => {
    const { layer, starts } = withLinkedScratch();
    return Effect.gen(function* () {
      const { id } = yield* addZai("old-key");
      const started = yield* startOn(id, "One");
      const question = yield* openQuestionOf();
      yield* dropHeldKey(id);
      yield* call({ _tag: "AnswerQuestion", answer: "Allow", message: null, questionId: question.id });
      const detail = yield* settle(started.missionId, (current) => current.thread.state === "Failed");
      expect(detail.thread.failure).toContain("API key");
      expect(starts()).toEqual([]);
    }).pipe(Effect.provide(layer));
  });

  it.live("keeps one process while the key is unchanged, across a reload of the key from the Vault", () => {
    const { layer, starts } = withClaude({ keyCustodies: [protectedCustody()] });
    return Effect.gen(function* () {
      const { id } = yield* addZai("same-key");
      const started = yield* startOn(id, "One");
      yield* settle(started.missionId, idleWith(1));
      yield* dropHeldKey(id);
      yield* sendTo(started.threadId, "Two");
      yield* settle(started.missionId, idleWith(2));
      expect(starts()).toHaveLength(1);
    }).pipe(Effect.provide(layer));
  });

  it.live("fails with a reason, and starts no Claude Code, when the key cannot be read", () => {
    const custody = protectedCustody();
    const { layer, starts } = withClaude({ keyCustodies: [custody] });
    return Effect.gen(function* () {
      const { id } = yield* addZai("locked-key");
      yield* dropHeldKey(id);
      custody.locked = "The Keychain is locked.";
      const started = yield* startOn(id, "Hello");
      const detail = yield* settle(
        started.missionId,
        (current) => current.thread.failure !== null || idleWith(1)(current),
      );
      expect(detail.thread.failure).toContain("API key");
      expect(detail.messages.map((message) => message.sender)).toEqual(["user"]);
      // Never Claude Code signed in with the computer's own account instead of the key.
      expect(starts()).toEqual([]);
      // Once the Vault answers again, a retry reads the key and runs.
      custody.locked = null;
      yield* call({ _tag: "RetryThread", threadId: started.threadId });
      const retried = yield* settle(started.missionId, idleWith(1));
      expect(retried.thread.failure).toBeNull();
      expect(starts().map((start) => start.token)).toEqual(["locked-key"]);
      expect((yield* read(started.missionId)).thread.state).toBe("Resting");
    }).pipe(Effect.provide(layer));
  });
});

describe("a turn on an API key account whose key cannot be read", () => {
  it.live("is taken over by the thread's backup Companion, and the line says why", () => {
    const custody = protectedCustody();
    const { layer, starts } = withClaude({ keyCustodies: [custody] });
    return Effect.gen(function* () {
      const { id } = yield* addZai("locked-key");
      const started = yield* startOn(id, "One");
      yield* settle(started.missionId, idleWith(1));
      yield* call({
        _tag: "SetThreadBackups",
        backups: [{ accountId: null, effort: "low", harness: "claude", model: "opus" }],
        threadId: started.threadId,
      });
      yield* dropHeldKey(id);
      custody.locked = "The Keychain is locked.";
      yield* sendTo(started.threadId, "Two");
      const detail = yield* settle(
        started.missionId,
        (current) => current.handovers.length === 1 && current.thread.state === "Resting",
      );
      expect(detail.handovers[0]?.text).toMatch(/^Fell back to Claude/);
      expect(detail.handovers[0]?.text).toContain("API key");
      // The backup runs on the computer's own sign-in, never with the key it could not read.
      expect(starts()).toHaveLength(2);
      expect(starts()[1]?.token).not.toBe("locked-key");
    }).pipe(Effect.provide(layer));
  });
});

describe("removing a key account", () => {
  it.live("is refused while a quest that is not ended runs on it, and keeps its key", () => {
    const { layer } = withClaude({ keyCustodies: [protectedCustody()] });
    return Effect.gen(function* () {
      const { id } = yield* addZai("kept-key");
      const started = yield* startOn(id, "Hello");
      yield* settle(started.missionId, idleWith(1));
      const refused = yield* Effect.flip(call({ _tag: "RemoveAccount", accountId: id }));
      expect(refused.message).toContain("Not removed");
      const listed = yield* call({ _tag: "ListHarnesses" });
      const account = listed.harnesses
        .find((harness) => harness.name === "claude")
        ?.accounts.find((account) => account.id === id);
      expect(account).toMatchObject({ detail: "Z.ai · API key", signIn: "SignedIn" });
      // Ended, the quest no longer holds the account, and it goes with its key.
      const preview = yield* call({ _tag: "PreviewEnding", ending: "Archived", missionId: started.missionId });
      yield* call({
        _tag: "EndMission",
        ending: "Archived",
        missionId: started.missionId,
        snapshot: preview.snapshot,
      });
      const removed = yield* call({ _tag: "RemoveAccount", accountId: id });
      expect(removed.harnesses.find((harness) => harness.name === "claude")?.accounts).toHaveLength(1);
    }).pipe(Effect.provide(layer));
  });
});
