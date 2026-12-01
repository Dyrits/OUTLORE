import { describe, expect, it } from "@effect/vitest";
import type { BackupCompanion } from "@outlore/contracts";
import { Effect } from "effect";
import { SqlClient } from "effect/sql";
import { fallBackAfterFailure, fallBackAtBudget } from "../../src/work/fallbackChain.ts";
import { claude, codex, create, readRitual, run, runErrandOf, withService } from "../fixtures/rituals.ts";
import { call, read, settle, start } from "../fixtures/service.ts";

// The fallback chain (fallbackChain.ts): one walk through a thread's own backup Companions or a Ritual's fallback
// Companions, tested against both sources through the module's interface.

const pi: BackupCompanion = { accountId: null, effort: "default", harness: "pi", model: "default" };
const claudeHigh: BackupCompanion = { accountId: null, effort: "high", harness: "claude", model: "claude-opus-4-5" };
const codexHigh: BackupCompanion = { accountId: null, effort: "high", harness: "codex", model: "gpt-5" };
const tinyPngBase64 = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";

type ChainSource = "thread backups" | "Ritual fallbacks";

/** Sets up a thread on `claude` with the given chain under either source. */
const setupChain = (source: ChainSource, candidates: ReadonlyArray<BackupCompanion>) =>
  Effect.gen(function* () {
    if (source === "thread backups") {
      const quest = yield* start("Hello");
      yield* settle(quest.missionId, (detail) => detail.thread.state === "Resting");
      yield* call({ _tag: "ChangeThreadRunner", ...claude, threadId: quest.threadId });
      yield* call({ _tag: "SetThreadBackups", backups: candidates, threadId: quest.threadId });
      return { missionId: quest.missionId, ritualId: null as string | null, threadId: quest.threadId };
    }
    const created = yield* create("wait 60000", { fallbacks: candidates });
    yield* run(created);
    const underway = yield* settle(created.missionId, (detail) => {
      const errand = runErrandOf(detail);
      return errand !== null && errand.state === "Underway";
    });
    const errand = runErrandOf(underway);
    if (errand === null) return yield* Effect.die(new Error("No run errand beneath the Ritual."));
    return { missionId: created.missionId, ritualId: created.ritualId as string | null, threadId: errand.id };
  });

/** Reads the stored step for the source's chain. */
const readStep = (source: ChainSource, threadId: string, ritualId: string | null) =>
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    if (source === "thread backups") {
      const [row] = yield* sql<{ step: number }>`SELECT backup_step AS step FROM threads WHERE id = ${threadId}`;
      return row?.step ?? -1;
    }
    const [row] = yield* sql<{ step: number }>`SELECT fallback_step AS step FROM rituals WHERE id = ${ritualId}`;
    return row?.step ?? -1;
  });

describe("walking a fallback chain after a failure", () => {
  it.live.each(["thread backups", "Ritual fallbacks"] as const)(
    "advances the step and passes over the current runner and a removed account for %s",
    (source) =>
      withService(
        Effect.gen(function* () {
          const accounts = yield* call({ _tag: "AddAccount", harness: "claude", label: "Work" });
          const removedAccountId = accounts.harnesses.find((harness) => harness.name === "claude")?.accounts[1]?.id;
          if (removedAccountId === undefined || removedAccountId === null)
            return yield* Effect.die(new Error("Missing added account."));
          const removedAccount: BackupCompanion = { ...claude, accountId: removedAccountId };
          const chain = yield* setupChain(source, [claude, removedAccount, codex, codexHigh]);
          yield* call({ _tag: "RemoveAccount", accountId: removedAccountId });

          const first = yield* fallBackAfterFailure(chain.threadId, "Rate limit reached");
          expect(first.followUps.isChanged).toBe(true);
          expect(first.followUps.threadsToWake).toEqual([chain.threadId]);
          expect(yield* readStep(source, chain.threadId, chain.ritualId)).toBe(3);
          const afterFirst = yield* read(chain.missionId, chain.threadId);
          expect(afterFirst.thread).toMatchObject({ effort: "default", harness: "codex", model: "gpt-5" });
          expect(afterFirst.handovers.map((handover) => handover.text)).toEqual([
            "Fell back to Codex · gpt-5 · default effort · Rate limit reached",
          ]);

          const second = yield* fallBackAfterFailure(chain.threadId, "Second failure");
          expect(second.followUps.isChanged).toBe(true);
          expect(second.followUps.threadsToWake).toEqual([chain.threadId]);
          expect(yield* readStep(source, chain.threadId, chain.ritualId)).toBe(4);
          expect((yield* read(chain.missionId, chain.threadId)).thread).toMatchObject({
            effort: "high",
            harness: "codex",
            model: "gpt-5",
          });

          const usedUp = yield* fallBackAfterFailure(chain.threadId, "Third failure");
          expect(usedUp.followUps.threadsToWake).toEqual([]);
          if (source === "thread backups") {
            expect(usedUp.followUps.isChanged).toBe(false);
          } else {
            expect(usedUp.followUps.isChanged).toBe(true);
            expect((yield* readRitual(chain.missionId))?.lastRunState).toBe("Failed");
          }
        }),
      ),
  );

  it.live.each(["thread backups", "Ritual fallbacks"] as const)(
    "passes over a Companion that cannot read waiting images for %s",
    (source) =>
      withService(
        Effect.gen(function* () {
          const chain = yield* setupChain(source, [pi, codex]);
          if (source === "thread backups") {
            yield* call({
              _tag: "SendMessage",
              delivery: null,
              requestId: crypto.randomUUID(),
              text: "wait 60000",
              threadId: chain.threadId,
            });
            yield* settle(chain.missionId, (detail) => detail.thread.state === "Underway");
          }
          const attachment = yield* call({ _tag: "AddAttachment", data: tinyPngBase64, name: "note.png" });
          yield* call({
            _tag: "SendMessage",
            attachmentIds: [attachment.id],
            delivery: "Queue",
            requestId: crypto.randomUUID(),
            text: "Look at this image",
            threadId: chain.threadId,
          });

          const outcome = yield* fallBackAfterFailure(chain.threadId, "Provider unavailable");
          expect(outcome.followUps.isChanged).toBe(true);
          expect(outcome.followUps.threadsToWake).toEqual([chain.threadId]);
          expect(yield* readStep(source, chain.threadId, chain.ritualId)).toBe(2);
          expect((yield* read(chain.missionId, chain.threadId)).thread).toMatchObject({
            harness: "codex",
            model: "gpt-5",
          });
        }),
      ),
  );

  it.live("follows only the Ritual's chain for a run errand, never the errand's own backups", () =>
    withService(
      Effect.gen(function* () {
        const chain = yield* setupChain("Ritual fallbacks", []);
        // Even if the run errand somehow acquires its own backups, the Ritual's chain owns its failures.
        yield* call({ _tag: "SetThreadBackups", backups: [codex], threadId: chain.threadId });

        const outcome = yield* fallBackAfterFailure(chain.threadId, "Rate limit reached");
        expect(outcome.followUps.isChanged).toBe(true);
        expect(outcome.followUps.threadsToWake).toEqual([]);
        expect((yield* read(chain.missionId, chain.threadId)).thread).toMatchObject({
          harness: "claude",
          model: "claude-sonnet-5-5",
        });
        expect((yield* readRitual(chain.missionId))?.lastRunState).toBe("Failed");
      }),
    ),
  );

  it.live("follows the errand's own backups once the Ritual's run is Failed and the owner retries", () =>
    withService(
      Effect.gen(function* () {
        const chain = yield* setupChain("Ritual fallbacks", []);
        yield* call({ _tag: "SetThreadBackups", backups: [codex], threadId: chain.threadId });
        // The Ritual has no Companion left: the run is Failed, and the errand is as the failure left it.
        yield* fallBackAfterFailure(chain.threadId, "Rate limit reached");
        expect((yield* readRitual(chain.missionId))?.lastRunState).toBe("Failed");

        // The retried turn fails again: the Ritual no longer has a run under way, so the thread's own backups apply.
        const outcome = yield* fallBackAfterFailure(chain.threadId, "Rate limit reached");
        expect(outcome.followUps.isChanged).toBe(true);
        expect((yield* read(chain.missionId, chain.threadId)).thread).toMatchObject({ harness: "codex" });
      }),
    ),
  );
});

describe("walking a fallback chain at an account budget", () => {
  it.live("passes over backups on the same harness and account, and takes one on another account or harness", () =>
    withService(
      Effect.gen(function* () {
        const chain = yield* setupChain("thread backups", [claudeHigh, codex]);

        const first = yield* fallBackAtBudget(chain.threadId, "Account reached its budget");
        expect(first.followUps.isChanged).toBe(true);
        expect(first.followUps.threadsToWake).toEqual([chain.threadId]);
        expect(yield* readStep("thread backups", chain.threadId, null)).toBe(2);
        expect((yield* read(chain.missionId, chain.threadId)).thread).toMatchObject({
          harness: "codex",
          model: "gpt-5",
        });

        const second = yield* fallBackAtBudget(chain.threadId, "Account reached its budget");
        expect(second.followUps.isChanged).toBe(false);
        expect(second.followUps.threadsToWake).toEqual([]);
      }),
    ),
  );
});
