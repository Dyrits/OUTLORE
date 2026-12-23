import { describe, expect, it } from "@effect/vitest";
import type { BackupCompanion, HarnessName, MissionId, ThreadId } from "@outlore/contracts";
import { Effect } from "effect";
import { guildmaster, isIdle, say } from "../fixtures/guildmaster.ts";
import { call, settle, withService } from "../fixtures/service.ts";

type Place = { missionId: MissionId; threadId: ThreadId };

/** Waits until Chronicler is idle or asks the owner a question, and returns its detail. */
const waitOn = (place: Place) =>
  settle(
    place.missionId,
    (detail) => isIdle(detail) || detail.questions.some((question) => question.outcome === null),
    place.threadId,
  );

const codex: BackupCompanion = { accountId: null, effort: "default", harness: "codex", model: "gpt-5" };

/** Sets Heavy to the given Companion with one backup. */
const setHeavy = (primary: { effort: string; harness: HarnessName; model: string }) =>
  Effect.gen(function* () {
    yield* call({
      _tag: "ChangeSettings",
      change: { tiers: { Heavy: { ...primary, accountId: null, backups: [codex] } } },
    });
  });

describe("proposing quests and creating Rituals on presets", () => {
  it.live("makes a Ritual on a preset with the preset's backups as its fallbacks", () =>
    withService(
      Effect.gen(function* () {
        yield* setHeavy({ effort: "high", harness: "claude", model: "claude-opus-5-5" });
        const place = yield* guildmaster;
        const ritual = {
          instruction: "Check it",
          schedule: { _tag: "Hourly", hours: 1 },
          tier: "Heavy",
          title: "Heavy check",
        };
        yield* say(place.threadId, `call create_ritual ${JSON.stringify(ritual)}`);
        const asked = yield* waitOn(place);
        const question = asked.questions.find((candidate) => candidate.outcome === null);
        if (question === undefined) return yield* Effect.die("No confirmation");
        yield* call({ _tag: "AnswerQuestion", answer: "Allow", message: null, questionId: question.id });
        yield* settle(place.missionId, isIdle, place.threadId);
        expect((yield* call({ _tag: "ListRituals" }))[0]?.fallbacks).toEqual([codex]);
      }),
    ),
  );

  it.live("tells the owner in its question when a Ritual on a preset brings fallback Companions", () =>
    withService(
      Effect.gen(function* () {
        yield* setHeavy({ effort: "high", harness: "claude", model: "claude-opus-5-5" });
        const place = yield* guildmaster;
        const ritual = {
          instruction: "Check it",
          schedule: { _tag: "Hourly", hours: 1 },
          tier: "Heavy",
          title: "Heavy check",
        };
        yield* say(place.threadId, `call create_ritual ${JSON.stringify(ritual)}`);
        const asked = yield* waitOn(place);
        expect(asked.questions.find((question) => question.outcome === null)?.summary).toContain(
          "with 1 fallback from Heavy",
        );
      }),
    ),
  );

  it.live("gives a Ritual no fallbacks when Chronicler names a Companion of its own", () =>
    withService(
      Effect.gen(function* () {
        yield* setHeavy({ effort: "high", harness: "claude", model: "claude-opus-5-5" });
        const place = yield* guildmaster;
        const ritual = {
          effort: "low",
          instruction: "Check it",
          schedule: { _tag: "Hourly", hours: 1 },
          tier: "Heavy",
          title: "Heavy check",
        };
        yield* say(place.threadId, `call create_ritual ${JSON.stringify(ritual)}`);
        const asked = yield* waitOn(place);
        expect(asked.questions.find((question) => question.outcome === null)?.summary).not.toContain("fallback");
      }),
    ),
  );
});
