import { mkdirSync, realpathSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "@effect/vitest";
import { type MissionId, mentionReferencesOf, mentionTokenOf, pathTokensOf, type ThreadId } from "@outlore/contracts";
import { Effect } from "effect";
import { afterEach } from "vitest";
import { pathNoteOf } from "../../src/work/mentions.ts";
import { isIdle, lastAgentText } from "../fixtures/guildmaster.ts";
import { call, fixture, open, read, send, settle, start, tool } from "../fixtures/service.ts";

// Quests, errands, and outposts named with `@` (thread-messaging, Who can message whom; CHG-0181).

const fixtures: ReturnType<typeof fixture>[] = [];
afterEach(() => {
  for (const value of fixtures.splice(0)) value.remove();
});

/** Runs a check on a service whose data folder also holds a folder to tie an outpost to. */
const withService = <Value, Failure, Requirements>(
  body: (folder: string) => Effect.Effect<Value, Failure, Requirements>,
) => {
  const value = fixture();
  fixtures.push(value);
  // A real path, as an outpost stores it: the temporary folder is a link on macOS.
  const folder = join(realpathSync(value.directory), "garden");
  mkdirSync(folder);
  return body(folder).pipe(Effect.provide(value.layer));
};

/** A quest with a known title, settled after its first turn. */
const startQuest = (title: string, workspacePath: string | null = null) =>
  Effect.gen(function* () {
    const started = yield* start("Hello", workspacePath);
    yield* settle(started.missionId, isIdle);
    yield* call({ _tag: "RenameMission", missionId: started.missionId, title });
    return started;
  });

/** Sends the owner's message and waits for the thread's reply to it. */
const say = (missionId: MissionId, threadId: ThreadId, text: string) =>
  Effect.gen(function* () {
    const before = (yield* read(missionId, threadId)).messages.length;
    yield* send(threadId, text);
    return lastAgentText(
      yield* settle(missionId, (detail) => detail.messages.length >= before + 2 && isIdle(detail), threadId),
    );
  });

const archive = (missionId: MissionId) =>
  Effect.gen(function* () {
    const preview = yield* call({ _tag: "PreviewEnding", ending: "Archived", missionId });
    yield* call({ _tag: "EndMission", ending: "Archived", missionId, snapshot: preview.snapshot });
  });

describe("reading references in a message", () => {
  it.live("does not grant reach or claim to grant it from a Ritual run's trigger and instruction", () =>
    withService(() =>
      Effect.gen(function* () {
        const target = yield* startQuest("Other work");
        const reference = mentionTokenOf({ id: target.missionId, kind: "quest" });
        const ritual = yield* call({
          _tag: "CreateRitual",
          fallbacks: [],
          instruction: `Check ${reference}`,
          primary: { accountId: null, effort: "default", harness: "claude", model: "claude-sonnet-5-5" },
          requestId: crypto.randomUUID(),
          schedule: { _tag: "Daily", time: "07:00" },
          title: "Check work",
          workspacePath: null,
        });
        yield* call({ _tag: "RunRitual", ritualId: ritual.ritualId });
        const settled = yield* settle(ritual.missionId, (detail) => {
          const errand = detail.threads.find(
            (thread) => thread.parentId === detail.mission.topThreadId && thread.isAside === false,
          );
          return errand !== undefined && errand.state === "Resting";
        });
        const errand = settled.threads.find(
          (thread) => thread.parentId === settled.mission.topThreadId && thread.isAside === false,
        );
        if (errand === undefined) return yield* Effect.die("No run errand");
        // The errand's opening request wears the touch of the run's trigger: it grants no reach of its own.
        expect(yield* tool(errand.id, "read_journal", { mission: target.missionId })).toContain("Only the assistant");
        expect(yield* tool(errand.id, "send_thread_message", { text: "Hi", to: target.threadId })).toContain(
          "Not sent",
        );
        const run = yield* read(ritual.missionId, errand.id);
        expect(lastAgentText(run)).not.toContain("This turn you may read its journal");
        yield* say(ritual.missionId, errand.id, `Ask ${reference}`);
        expect(yield* tool(errand.id, "read_journal", { mission: target.missionId })).not.toContain(
          "Only the assistant",
        );
      }),
    ),
  );

  it("reads quest, errand, and outpost tokens once each, and leaves workspace paths alone", () => {
    const text = "Ask #quest:1a-2b, then #side-quest:3c and #outpost:4d; #quest:1a-2b again. Read +src/index.ts.";
    expect(mentionReferencesOf(text)).toEqual([
      { id: "1a-2b", kind: "quest" },
      { id: "3c", kind: "side-quest" },
      { id: "4d", kind: "outpost" },
    ]);
    expect(pathTokensOf(text).map((token) => token.path)).toContain("src/index.ts");
    expect(mentionReferencesOf("#quest: and #quests:1 and #notes/quest:1 and @quest:1a")).toEqual([]);
  });
});

describe("offering quests, errands, and outposts to the @ menu", () => {
  it.live("lists open quests with their errands beneath, then outposts, and leaves out archived quests", () =>
    withService((folder) =>
      Effect.gen(function* () {
        yield* call({ _tag: "CreateOutpost", name: "Garden", path: folder });
        const login = yield* startQuest("Fix login", folder);
        const side = yield* open(login.threadId, "Write the tests");
        yield* settle(login.missionId, (detail) => detail.threads.every((thread) => thread.state !== "Underway"));
        const old = yield* startQuest("Old work");
        yield* archive(old.missionId);

        const listed = yield* call({ _tag: "ListMentionables" });
        expect(listed.find((each) => each.id === login.missionId)).toEqual({
          detail: "garden",
          id: login.missionId,
          kind: "quest",
          trail: ["Fix login"],
        });
        const sideQuest = listed.find((each) => each.id === side.threadId);
        expect(sideQuest?.kind).toBe("side-quest");
        expect(sideQuest?.trail[0]).toBe("Fix login");
        expect(sideQuest?.trail).toHaveLength(2);
        expect(listed.find((each) => each.kind === "outpost")).toMatchObject({ detail: folder, trail: ["garden"] });
        expect(listed.some((each) => each.id === old.missionId)).toBe(false);
        expect(listed.some((each) => each.trail[0] === "Chronicler")).toBe(false);
      }),
    ),
  );
});

describe("resolving the owner's mentions for the receiving thread", () => {
  it.live("appends what each mentioned quest and outpost is, with its ids, after the owner's unchanged words", () =>
    withService((folder) =>
      Effect.gen(function* () {
        yield* call({ _tag: "CreateOutpost", name: "Garden", path: folder });
        const outpost = (yield* call({ _tag: "ListMentionables" })).find((each) => each.kind === "outpost");
        const login = yield* startQuest("Fix login", folder);
        const here = yield* startQuest("Release notes");
        const text = `Compare with ${mentionTokenOf({ id: login.missionId, kind: "quest" })} in ${mentionTokenOf({ id: outpost?.id ?? "", kind: "outpost" })}`;

        const reply = yield* say(here.missionId, here.threadId, text);

        expect(reply).toContain(text);
        expect(reply).toContain(
          `Quest "Fix login" (id ${login.missionId}, state Resting, outpost garden, top thread id ${login.threadId})`,
        );
        expect(reply).toContain(`Outpost "garden" (id ${outpost?.id}, folder ${folder})`);
        const stored = (yield* read(here.missionId)).messages.find(
          (message) => message.sender === "user" && message.text === text,
        );
        expect(stored?.text).toBe(text);
      }),
    ),
  );

  it.live("says an archived quest's mention names nothing open", () =>
    withService(() =>
      Effect.gen(function* () {
        const old = yield* startQuest("Old work");
        yield* archive(old.missionId);
        const here = yield* startQuest("Release notes");
        const reply = yield* say(
          here.missionId,
          here.threadId,
          `See ${mentionTokenOf({ id: old.missionId, kind: "quest" })}`,
        );
        expect(reply).toContain("archived or deleted");
        expect(reply).not.toContain('Quest "Old work"');
      }),
    ),
  );
});

describe("reaching a quest the owner mentioned", () => {
  it.live("refuses another quest's journal and top thread without a mention, as before", () =>
    withService(() =>
      Effect.gen(function* () {
        const login = yield* startQuest("Fix login");
        const here = yield* startQuest("Release notes");
        yield* say(here.missionId, here.threadId, "Ask the other quest");

        const journal = yield* tool(here.threadId, "read_journal", { mission: login.missionId });
        expect(journal).toContain("Only the assistant reads another quest's journal");
        const sent = yield* tool(here.threadId, "send_thread_message", { text: "Hi", to: login.threadId });
        expect(sent).toContain("Not sent");
      }),
    ),
  );

  it.live("opens the mentioned quest's journal and top thread for that turn only", () =>
    withService(() =>
      Effect.gen(function* () {
        const login = yield* startQuest("Fix login");
        const other = yield* startQuest("Unrelated");
        const here = yield* startQuest("Release notes");
        yield* say(
          here.missionId,
          here.threadId,
          `Ask ${mentionTokenOf({ id: login.missionId, kind: "quest" })} how it went`,
        );

        const journal = yield* tool(here.threadId, "read_journal", { mission: login.missionId });
        expect(journal).not.toContain("Only the assistant");
        expect(yield* tool(here.threadId, "read_journal", { mission: other.missionId })).toContain(
          "Only the assistant",
        );
        expect(yield* tool(here.threadId, "send_thread_message", { text: "How did it go?", to: login.threadId })).toBe(
          "Sent.",
        );
        expect(yield* tool(here.threadId, "send_thread_message", { text: "Hi", to: other.threadId })).toContain(
          "Not sent",
        );
        const received = yield* settle(login.missionId, (detail) =>
          detail.messages.some(
            (message) => message.fromThreadId === here.threadId && message.text === "How did it go?",
          ),
        );
        expect(received.messages.find((message) => message.text === "How did it go?")?.fromMissionId).toBe(
          here.missionId,
        );

        // The next turn, with no mention, is back to the tree's rules.
        yield* say(here.missionId, here.threadId, "Thanks");
        expect(yield* tool(here.threadId, "read_journal", { mission: login.missionId })).toContain(
          "Only the assistant",
        );
        expect(yield* tool(here.threadId, "send_thread_message", { text: "Again", to: login.threadId })).toContain(
          "Not sent",
        );
      }),
    ),
  );

  it.live("lets the mentioned quest answer the thread that wrote to it", () =>
    withService(() =>
      Effect.gen(function* () {
        const login = yield* startQuest("Fix login");
        const here = yield* startQuest("Release notes");
        yield* say(here.missionId, here.threadId, `Ask ${mentionTokenOf({ id: login.missionId, kind: "quest" })}`);
        yield* tool(here.threadId, "send_thread_message", { text: "Which version?", to: login.threadId });
        yield* settle(
          login.missionId,
          (detail) => detail.messages.some((message) => message.text === "Which version?") && isIdle(detail),
        );

        expect(yield* tool(login.threadId, "send_thread_message", { text: "Version 2.", to: here.threadId })).toBe(
          "Sent.",
        );
        yield* settle(here.missionId, (detail) => detail.messages.some((message) => message.text === "Version 2."));
      }),
    ),
  );

  it.live("reaches a mentioned errand and reads its quest's journal", () =>
    withService(() =>
      Effect.gen(function* () {
        const login = yield* startQuest("Fix login");
        const side = yield* open(login.threadId, "Write the tests");
        yield* settle(login.missionId, (detail) => detail.threads.every((thread) => thread.state !== "Underway"));
        const here = yield* startQuest("Release notes");
        const reply = yield* say(
          here.missionId,
          here.threadId,
          `Check ${mentionTokenOf({ id: side.threadId, kind: "side-quest" })}`,
        );
        expect(reply).toContain(`(thread id ${side.threadId}`);

        expect(yield* tool(here.threadId, "read_journal", { mission: login.missionId })).not.toContain(
          "Only the assistant",
        );
        expect(yield* tool(here.threadId, "send_thread_message", { text: "Done yet?", to: side.threadId })).toBe(
          "Sent.",
        );
        expect(yield* tool(here.threadId, "send_thread_message", { text: "Hi", to: login.threadId })).toContain(
          "Not sent",
        );
      }),
    ),
  );

  it.live("grants nothing for an archived quest's mention", () =>
    withService(() =>
      Effect.gen(function* () {
        const old = yield* startQuest("Old work");
        yield* archive(old.missionId);
        const here = yield* startQuest("Release notes");
        yield* say(here.missionId, here.threadId, `See ${mentionTokenOf({ id: old.missionId, kind: "quest" })}`);
        expect(yield* tool(here.threadId, "read_journal", { mission: old.missionId })).toContain("Only the assistant");
        expect(yield* tool(here.threadId, "send_thread_message", { text: "Hi", to: old.threadId })).toContain(
          "Not sent",
        );
      }),
    ),
  );

  it.live("grants nothing for an outpost's mention, even of the outpost a quest sits in", () =>
    withService((folder) =>
      Effect.gen(function* () {
        yield* call({ _tag: "CreateOutpost", name: "Garden", path: folder });
        const outpost = (yield* call({ _tag: "ListMentionables" })).find((each) => each.kind === "outpost");
        const login = yield* startQuest("Fix login", folder);
        const here = yield* startQuest("Release notes");
        const reply = yield* say(
          here.missionId,
          here.threadId,
          `Look in ${mentionTokenOf({ id: outpost?.id ?? "", kind: "outpost" })}`,
        );
        expect(reply).toContain(`Outpost "garden"`);

        expect(yield* tool(here.threadId, "read_journal", { mission: login.missionId })).toContain(
          "Only the assistant",
        );
        expect(yield* tool(here.threadId, "send_thread_message", { text: "Hi", to: login.threadId })).toContain(
          "Not sent",
        );
      }),
    ),
  );

  it.live("grants nothing for an @ a thread wrote: only the owner's mentions open a way", () =>
    withService(() =>
      Effect.gen(function* () {
        const login = yield* startQuest("Fix login");
        const other = yield* startQuest("Unrelated");
        const here = yield* startQuest("Release notes");
        yield* say(here.missionId, here.threadId, `Ask ${mentionTokenOf({ id: login.missionId, kind: "quest" })}`);
        const text = `See ${mentionTokenOf({ id: other.missionId, kind: "quest" })}`;
        yield* tool(here.threadId, "send_thread_message", { text, to: login.threadId });
        yield* settle(
          login.missionId,
          (detail) => detail.messages.some((message) => message.text === text) && isIdle(detail),
        );

        expect(yield* tool(login.threadId, "read_journal", { mission: other.missionId })).toContain(
          "Only the assistant",
        );
        expect(yield* tool(login.threadId, "send_thread_message", { text: "Hi", to: other.threadId })).toContain(
          "Not sent",
        );
        // The thread that wrote can still be answered, as before.
        expect(yield* tool(login.threadId, "send_thread_message", { text: "Noted", to: here.threadId })).toBe("Sent.");
      }),
    ),
  );
});

describe("what the owner's $skill and +path words reach a thread as", () => {
  it.live("delivers a $skill's instructions pointer and a +path's note with the message", () =>
    withService((folder) =>
      Effect.gen(function* () {
        mkdirSync(join(folder, ".agents", "skills", "challenge"), { recursive: true });
        writeFileSync(
          join(folder, ".agents", "skills", "challenge", "SKILL.md"),
          "---\nname: challenge\ndescription: Challenge a plan\n---\n",
        );
        const here = yield* startQuest("Release notes", folder);
        // No slash in the text: the skills are looked for because of the `$`, not because of a path.
        const skill = yield* say(here.missionId, here.threadId, "Run $challenge now");
        expect(skill).toContain("- $challenge: read ");
        expect(skill).toContain("SKILL.md and follow its instructions.");
        const path = yield* say(here.missionId, here.threadId, "Open +src/index.ts");
        expect(path).toContain("+src/index.ts = src/index.ts");
      }),
    ),
  );
});

describe("telling a thread what a +path names", () => {
  it("says each file or folder once, relative to the working folder, and is empty when there is none", () => {
    expect(pathNoteOf("Compare +src/a.ts with +.gitignore and +src/a.ts, a + b")).toBe(
      "\n\n[The owner named these files or folders with +, relative to your working folder: +src/a.ts = src/a.ts, +.gitignore = .gitignore.]",
    );
    expect(pathNoteOf("nothing named, 1 + 1")).toBe("");
  });
});
