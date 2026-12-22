import { describe, expect, it } from "@effect/vitest";
import type { MissionId, ThreadId } from "@outlore/contracts";
import { Effect, Layer } from "effect";
import { SqlClient } from "effect/sql";
import { afterEach } from "vitest";
import { Harness, type TurnRequest } from "../../src/core/index.ts";
import { withClaude } from "../fixtures/claude.ts";
import { guildmaster } from "../fixtures/guildmaster.ts";
import { save } from "../fixtures/lore.ts";
import { receivedFor, recordingHarnessLayer } from "../fixtures/recordingHarness.ts";
import { fixture, send, settle, startMission } from "../fixtures/service.ts";
import { idleWith } from "../fixtures/standIns.ts";

// A resumed session still holds what it was given, so a later turn's note gives lore and the journal again only when
// they changed (scoped-intel, Recall). Only a harness that reports compacting its context is trusted to still hold it.

const fixtures: ReturnType<typeof fixture>[] = [];
afterEach(() => {
  for (const value of fixtures.splice(0)) value.remove();
});

const unchangedLore = "# Lore at this turn\nUnchanged since it was last given above.";
const unchangedJournal = "# Quest journal at this turn\nUnchanged since it was last given above.";
const loreText = "Run the tests before a commit.";

/** The recording harness, whose turn for "cut short" comes back as one that was interrupted. */
const interrupting = (received: Array<TurnRequest>) =>
  Layer.effect(
    Harness,
    Effect.gen(function* () {
      const recording = yield* Harness;
      return Harness.of({
        ...recording,
        runTurn: (request) =>
          recording
            .runTurn(request)
            .pipe(Effect.map((outcome) => ({ ...outcome, isInterrupted: request.text === "cut short" }))),
      });
    }),
  ).pipe(Layer.provide(recordingHarnessLayer(received)));

const service = () => {
  const requests: Array<TurnRequest> = [];
  const value = fixture(undefined, undefined, recordingHarnessLayer(requests));
  fixtures.push(value);
  return { requests, value };
};

/** A quest whose top thread has finished a first turn, on the given harness. */
const idle = (harness: "claude" | "codex" = "claude") =>
  Effect.gen(function* () {
    const started = yield* startMission({ harness, text: "Hello" });
    yield* settle(started.missionId, (detail) => detail.thread.state === "Resting");
    return started;
  });

/** Sends a message and returns what the harness was given for the turn it started, once that turn has ended. */
const turn = (requests: Array<TurnRequest>, missionId: MissionId, threadId: ThreadId, text: string) =>
  Effect.gen(function* () {
    const before = requests.length;
    yield* send(threadId, text);
    for (let attempt = 0; attempt < 300 && requests.length === before; attempt++) yield* Effect.sleep("10 millis");
    const request = yield* receivedFor(requests, threadId);
    yield* settle(missionId, (detail) => detail.thread.state !== "Underway");
    return request;
  });

describe("the turn note of a resumed session", () => {
  it.live("gives lore and the journal in full once, then only when they change", () => {
    const { requests, value } = service();
    return Effect.gen(function* () {
      const { missionId, threadId } = yield* idle();
      const [first] = requests;
      expect(first?.note).toContain("Global lore, as an index");

      const second = yield* turn(requests, missionId, threadId, "again");
      expect(second.note).toContain(unchangedLore);
      expect(second.note).toContain(unchangedJournal);
      expect(second.note).not.toContain("Global lore, as an index");
      expect(second.note).toContain("Your title:");

      yield* save(threadId, loreText, "thread", "rule");
      const third = yield* turn(requests, missionId, threadId, "once more");
      expect(third.note).toContain(loreText);
      expect(third.note).toContain(unchangedJournal);

      const fourth = yield* turn(requests, missionId, threadId, "and again");
      expect(fourth.note).toContain(unchangedLore);
      expect(fourth.note).not.toContain(loreText);
    }).pipe(Effect.provide(value.layer));
  });

  it.live("gives them in full after the harness compacts its context", () => {
    const { requests, value } = service();
    return Effect.gen(function* () {
      const { missionId, threadId } = yield* idle();
      yield* turn(requests, missionId, threadId, "compact");
      const next = yield* turn(requests, missionId, threadId, "again");
      expect(next.note).toContain("Global lore, as an index");
      expect(next.note).not.toContain("Unchanged since");
    }).pipe(Effect.provide(value.layer));
  });

  it.live("gives them in full after a turn that failed", () => {
    const { requests, value } = service();
    return Effect.gen(function* () {
      const { missionId, threadId } = yield* idle();
      yield* turn(requests, missionId, threadId, "fail claude no network");
      const next = yield* turn(requests, missionId, threadId, "again");
      expect(next.note).not.toContain("Unchanged since");
    }).pipe(Effect.provide(value.layer));
  });

  it.live("gives them in full every turn on a harness that does not report compaction", () => {
    const { requests, value } = service();
    return Effect.gen(function* () {
      const { missionId, threadId } = yield* idle("codex");
      const second = yield* turn(requests, missionId, threadId, "again");
      expect(second.sessionId).not.toBeNull();
      expect(second.note).not.toContain("Unchanged since");
    }).pipe(Effect.provide(value.layer));
  });

  it.live("gives them in full to a new session", () => {
    const { requests, value } = service();
    return Effect.gen(function* () {
      const { missionId, threadId } = yield* idle();
      // As a change of account or model that cannot resume leaves the thread (handover.ts).
      const sql = yield* SqlClient.SqlClient;
      yield* sql`UPDATE threads SET session_id = NULL WHERE id = ${threadId}`;
      const next = yield* turn(requests, missionId, threadId, "again");
      expect(next.sessionId).toBeNull();
      expect(next.note).not.toContain("Unchanged since");
    }).pipe(Effect.provide(value.layer));
  });

  it.live("gives them in full after a turn the harness reports as interrupted", () => {
    const requests: Array<TurnRequest> = [];
    const value = fixture(undefined, undefined, interrupting(requests));
    fixtures.push(value);
    return Effect.gen(function* () {
      const { missionId, threadId } = yield* idle();
      yield* turn(requests, missionId, threadId, "cut short");
      const next = yield* turn(requests, missionId, threadId, "again");
      expect(next.sessionId).not.toBeNull();
      expect(next.note).not.toContain("Unchanged since");
    }).pipe(Effect.provide(value.layer));
  });

  it.live("gives them in full after the service restarts", () => {
    const { requests, value } = service();
    return Effect.gen(function* () {
      const { missionId, threadId } = yield* idle().pipe(Effect.provide(value.layer));
      const next = yield* turn(requests, missionId, threadId, "again").pipe(Effect.provide(value.layer));
      expect(next.sessionId).not.toBeNull();
      expect(next.note).not.toContain("Unchanged since");
    });
  });

  it.live("gives Chronicler its dashboard in full on every turn", () => {
    const { requests, value } = service();
    return Effect.gen(function* () {
      const { missionId, threadId } = yield* guildmaster;
      yield* turn(requests, missionId, threadId, "Hello");
      const next = yield* turn(requests, missionId, threadId, "again");
      expect(next.note).toContain(unchangedLore);
      expect(next.note).toContain("No outpost exists yet");
      expect(next.note).toContain("# Quests, latest first");
    }).pipe(Effect.provide(value.layer));
  });

  // A background wake sends Claude Code no message, so the session holds only what it held before.
  for (const [name, hasNewLore] of [
    ["gives the next turn what changed before a background wake", true],
    ["still holds what it was given before a background wake", false],
  ] as const)
    it.live(name, () => {
      const { layer } = withClaude();
      return Effect.gen(function* () {
        const { missionId, threadId } = yield* startMission({ text: "background 1500" });
        yield* settle(missionId, (detail) => detail.thread.state === "Waiting");
        if (hasNewLore) yield* save(threadId, loreText, "thread", "rule");
        yield* settle(missionId, idleWith(2));
        yield* send(threadId, "Two");
        const detail = yield* settle(missionId, idleWith(3));
        const reply = detail.messages.findLast((message) => message.sender === "agent")?.text;
        expect(reply).toContain("Two");
        expect(reply?.includes(loreText)).toBe(hasNewLore);
        expect(reply?.includes(unchangedLore)).toBe(!hasNewLore);
      }).pipe(Effect.provide(layer));
    });

  // The Claude Code stand-in echoes what it is sent, the note included.
  for (const [name, compacted] of [
    ["keeps them out of the next turn when Claude Code did not compact", undefined],
    ["gives them again when Claude Code reports that it compacted", "245000"],
  ] as const)
    it.live(name, () => {
      if (compacted !== undefined) process.env.STAND_IN_COMPACT = compacted;
      const { layer } = withClaude();
      return Effect.gen(function* () {
        const { missionId, threadId } = yield* startMission({ text: "One" });
        yield* settle(missionId, idleWith(1));
        yield* send(threadId, "Two");
        const detail = yield* settle(missionId, idleWith(2));
        const reply = detail.messages.findLast((message) => message.sender === "agent")?.text;
        expect(reply).toContain("Two");
        expect(reply?.includes(unchangedLore)).toBe(compacted === undefined);
      }).pipe(Effect.provide(layer));
    });
});
