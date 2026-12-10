import { describe, expect, it } from "@effect/vitest";
import { ThreadId } from "@outlore/contracts";
import { Effect } from "effect";
import { afterEach } from "vitest";
import { Endpoints, tokensOf } from "../../src/core/index.ts";
import { insertThread } from "../../src/work/errandRecording.ts";
import { phoneToolDefinitions } from "../../src/work/phoneToolDefinitions.ts";
import { RecordedWakes } from "../../src/work/recordedWakes.ts";
import {
  mayCallThreadTool,
  readThreadKind,
  type ThreadKind,
  threadKindOf,
  threadKindRules,
  threadKinds,
  threadToolRefusalOf,
} from "../../src/work/threadKind.ts";
import { type ThreadToolName, threadTools, toolListing, toolListingOf } from "../../src/work/threadTools.ts";
import { companionRows, repliesOf, token } from "../fixtures/companions.ts";
import { call, fixture, open, send, settle, start, tool } from "../fixtures/service.ts";

const fixtures: ReturnType<typeof fixture>[] = [];
const setup = () => {
  const value = fixture();
  fixtures.push(value);
  return value;
};
afterEach(() => {
  for (const value of fixtures.splice(0)) value.remove();
});

const allToolNames = (Object.keys(threadTools) satisfies ReadonlyArray<string>).toSorted();
const allPhoneTools = new Set(Object.keys(phoneToolDefinitions));
const chroniclerOnlyTools: ReadonlyArray<ThreadToolName> = [
  "create_outpost",
  "read_app_guide",
  "read_control_history",
  "read_settings",
  "rename_outpost",
];
const ritualStructuralTools: ReadonlyArray<ThreadToolName> = ["act_on_mission", "change_setting"];
const allChroniclerTools: ReadonlyArray<ThreadToolName> = [...chroniclerOnlyTools, ...ritualStructuralTools];

/** Calls `tools/list` on a thread's loopback MCP endpoint and returns the listed tool names. */
const listToolsOverMcp = (threadId: ThreadId) =>
  Effect.gen(function* () {
    const url = yield* (yield* Endpoints).urlFor(threadId);
    const response = yield* Effect.promise(() =>
      fetch(url, {
        body: JSON.stringify({ id: 1, jsonrpc: "2.0", method: "tools/list", params: {} }),
        headers: { "content-type": "application/json" },
        method: "POST",
      }).then((res) => res.json() as Promise<{ result: { tools: ReadonlyArray<{ name: string }> } }>),
    );
    return response.result.tools.map((entry) => entry.name);
  });

describe("thread kind rules and tool scope", () => {
  it("lists exactly the tools each kind may call across the full kind x tool matrix", () => {
    const expectedRefused: Record<ThreadKind, ReadonlyArray<string>> = {
      aside: [...allChroniclerTools, "forward_message", "update_journal"].toSorted(),
      channel: ["open_thread"],
      chronicler: ["forward_message", "open_thread"],
      companion: allToolNames.filter((name) => name !== "answer_prompt" && name !== "request_approval"),
      errand: [...allChroniclerTools, "forward_message"].toSorted(),
      quest: [...allChroniclerTools, "forward_message"].toSorted(),
      ritualRun: [...chroniclerOnlyTools, "forward_message"].toSorted(),
    };

    for (const kind of threadKinds) {
      const listed = new Set(toolListingOf(kind, true, allPhoneTools).map((entry) => entry.name));
      const refused: string[] = [];
      for (const name of allToolNames) {
        const isAllowed = mayCallThreadTool(kind, name);
        const refusal = threadToolRefusalOf(kind, name);
        expect(listed.has(name), `${kind} × ${name} listing`).toBe(isAllowed);
        expect(refusal === null, `${kind} × ${name} refusal`).toBe(isAllowed);
        if (!isAllowed) {
          expect(refusal?.length ?? 0, `${kind} × ${name} refusal text`).toBeGreaterThan(0);
          refused.push(name);
        }
      }
      expect(refused.toSorted(), kind).toEqual(expectedRefused[kind]);
    }
  });

  it("refuses connector tools and Code Mode for a Companion while allowing them for other kinds", () => {
    for (const kind of threadKinds) {
      const connectorRefusal = threadToolRefusalOf(kind, "github__list_issues");
      const codeModeRefusal = threadToolRefusalOf(kind, "run_code");
      if (kind === "companion") {
        expect(connectorRefusal).toContain("no Outlore tools beyond asking the owner");
        expect(codeModeRefusal).toContain("no Outlore tools beyond asking the owner");
      } else {
        expect(connectorRefusal).toBeNull();
        expect(codeModeRefusal).toBeNull();
      }
    }
  });

  it("derives every thread kind from its stored flags with unambiguous precedence", () => {
    const base = {
      hasParent: false,
      isAside: false,
      isChannel: false,
      isChronicler: false,
      isCompanion: false,
      isRitualRun: false,
    };
    expect(threadKindOf(base)).toBe("quest");
    expect(threadKindOf({ ...base, hasParent: true })).toBe("errand");
    expect(threadKindOf({ ...base, hasParent: true, isAside: true })).toBe("aside");
    expect(threadKindOf({ ...base, hasParent: true, isRitualRun: true })).toBe("ritualRun");
    expect(threadKindOf({ ...base, hasParent: true, isAside: true, isRitualRun: true })).toBe("aside");
    expect(threadKindOf({ ...base, isChronicler: true })).toBe("chronicler");
    expect(threadKindOf({ ...base, isChannel: true, isChronicler: true })).toBe("channel");
    expect(threadKindOf({ ...base, isCompanion: true })).toBe("companion");
  });

  it("saves prompt tokens on quests, errands, asides, Ritual runs, and Companions compared to the unfiltered listing", () => {
    const unfiltered = toolListing.filter((entry) => !allPhoneTools.has(entry.name));
    const unfilteredTokens = tokensOf(JSON.stringify(unfiltered));
    const questTokens = tokensOf(JSON.stringify(toolListingOf("quest", true)));
    const asideTokens = tokensOf(JSON.stringify(toolListingOf("aside", true)));
    const ritualRunTokens = tokensOf(JSON.stringify(toolListingOf("ritualRun", true)));
    const companionTokens = tokensOf(JSON.stringify(toolListingOf("companion", true)));

    expect(unfilteredTokens - questTokens).toBeGreaterThan(800);
    expect(unfilteredTokens - asideTokens).toBeGreaterThan(unfilteredTokens - questTokens);
    expect(unfilteredTokens - ritualRunTokens).toBeGreaterThan(400);
    expect(unfilteredTokens - companionTokens).toBeGreaterThan(2500);
    expect(threadKindRules.companion.onlyTools?.size).toBe(2);
  });

  it.live(
    "identifies all seven thread kinds in SQLite, scopes MCP tools/list per kind, and still enforces calls server-side",
    () =>
      Effect.gen(function* () {
        const chronicler = yield* call({ _tag: "ReadGuildmaster" });
        const channel = yield* call({ _tag: "ReadGuildmaster", channelId: null });
        const quest = yield* start("Hello");
        yield* settle(quest.missionId, (detail) => detail.thread.state === "Resting");
        const errand = yield* open(quest.threadId, "Check something");
        yield* settle(quest.missionId, (detail) => detail.thread.state === "Resting", errand.threadId);
        const aside = yield* insertThread({
          backups: [],
          choice: { effort: null, harness: null, model: null },
          isAside: true,
          isOpenedByAgent: false,
          isOwnCopyAsked: false,
          parentId: quest.threadId,
          text: "Quick tangent",
          title: "Tangent",
        });
        const ritual = yield* call({
          _tag: "CreateRitual",
          fallbacks: [],
          instruction: "Say hello",
          primary: { accountId: null, effort: "default", harness: "claude", model: "default" },
          requestId: crypto.randomUUID(),
          schedule: { _tag: "Daily", time: "09:00" },
          scope: [],
          title: "Morning check",
          workspacePath: null,
        });
        yield* call({ _tag: "RunRitual", ritualId: ritual.ritualId });
        const settledRitual = yield* settle(ritual.missionId, (detail) => {
          const runErrand = detail.threads.find((thread) => thread.parentId === detail.mission.topThreadId);
          return runErrand !== undefined && runErrand.state === "Resting";
        });
        const ritualRunId =
          settledRitual.threads.find((thread) => thread.parentId === settledRitual.mission.topThreadId)?.id ??
          ThreadId.make("");
        yield* send(quest.threadId, `${token("claude-sonnet-4-6", "claude")} What do you think?`);
        yield* settle(quest.missionId, (detail) => repliesOf(detail, "claude-sonnet-4-6").length === 1, quest.threadId);
        const [companionRow] = yield* companionRows;
        expect(companionRow).toBeDefined();
        const companionThreadId = ThreadId.make(companionRow?.threadId ?? "");

        const cases: ReadonlyArray<readonly [ThreadKind, ThreadId]> = [
          ["chronicler", chronicler.threadId],
          ["channel", channel.threadId],
          ["quest", quest.threadId],
          ["errand", errand.threadId],
          ["aside", ThreadId.make(aside.threadId)],
          ["companion", companionThreadId],
          ["ritualRun", ritualRunId],
        ];

        for (const [expectedKind, threadId] of cases) {
          expect(yield* readThreadKind(threadId), expectedKind).toBe(expectedKind);
          const listed = yield* listToolsOverMcp(threadId);
          const expected = toolListingOf(expectedKind, true).map((entry) => entry.name);
          expect(listed, `${expectedKind} MCP tools/list`).toEqual(expected);
          // Listing stays stable across repeated calls in the session.
          expect(yield* listToolsOverMcp(threadId), `${expectedKind} stable listing`).toEqual(listed);
        }

        // Server-side call checks still refuse unlisted tools (ADR 0005).
        expect(yield* tool(quest.threadId, "read_settings", {})).toContain("Only Chronicler reads the settings");
        expect(
          yield* tool(quest.threadId, "act_on_mission", { action: "Archive", mission: quest.missionId }),
        ).toContain("Only Chronicler acts on quests");
        expect(yield* tool(errand.threadId, "read_app_guide", {})).toContain("Only Chronicler reads the app guide");
        expect(yield* tool(chronicler.threadId, "open_thread", { request: "Do something" })).toContain(
          "opens no threads",
        );
        expect(yield* tool(channel.threadId, "open_thread", { request: "Do something" })).toContain("opens no threads");
        expect(yield* tool(ThreadId.make(aside.threadId), "update_journal", { entry: "Note" })).toContain(
          "aside does not update the journal",
        );
        expect(yield* tool(companionThreadId, "read_journal", {})).toContain(
          "no Outlore tools beyond asking the owner",
        );
        expect(yield* tool(ritualRunId, "create_outpost", { name: "Nope" })).toContain(
          "Only Chronicler makes outposts",
        );
        expect(yield* tool(ritualRunId, "read_control_history", {})).toContain("Only Chronicler reads this");
      }).pipe(Effect.provideService(RecordedWakes, new Set<string>()), Effect.provide(setup().layer)),
  );
});
