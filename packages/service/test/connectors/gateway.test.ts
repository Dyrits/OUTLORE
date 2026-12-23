import { describe, expect, it } from "@effect/vitest";
import { defaultRealmId } from "@outlore/contracts";
import { Effect } from "effect";
import { SqlClient } from "effect/sql";
import { testSecret } from "../fixtures/connectorBackend.ts";
import { install, inWorld, untilIdle, untilReplies } from "../fixtures/connectorWorld.ts";
import { listToolNames } from "../fixtures/mcp.ts";
import { call, startMission } from "../fixtures/service.ts";
import { folderIn } from "../work/guildmasterHelpers.ts";

const names = ["list-events", "create-event"].map((tool) => `calendar__${tool}`);
const switchOf = (connectorId: string, level: object, choice: "On" | "Off" | "Reset") =>
  call({ _tag: "SetConnectorSwitch", choice, connectorId, level: level as never });

/** A quest in a new outpost, waiting for its first turn to end. */
const questInOutpost = (directory: string, name: string) =>
  Effect.gen(function* () {
    const started = yield* startMission({ text: "Hello", workspacePath: folderIn(directory, name) });
    const detail = yield* untilIdle(started.missionId);
    return { ...started, outpostId: detail.mission.workspaceId };
  });

const toolsOf = (threadId: string) => listToolNames(threadId as never);

describe("which tools a thread is given", () => {
  it.live("gives an installed, connected connector's tools to every quest, an errand and Chronicler", () =>
    inWorld({}, (world) =>
      Effect.gen(function* () {
        yield* install("calendar");
        const quest = yield* startMission({ text: "Hello" });
        yield* untilIdle(quest.missionId);
        const errand = yield* call({
          _tag: "OpenThread",
          effort: "default",
          model: "default",
          parentThreadId: quest.threadId,
          requestId: crypto.randomUUID(),
          shouldStartAnyway: false,
          text: "Errand",
        });
        const chronicler = yield* call({ _tag: "ReadGuildmaster", channelId: null });
        for (const threadId of [quest.threadId, errand.threadId, chronicler.threadId])
          for (const name of names) expect(yield* toolsOf(threadId)).toContain(name);
        expect(world.calendar.state.listings).toBeGreaterThan(0);
      }),
    ),
  );

  it.live("gives no tool of an installed connector that is not connected, until it is", () =>
    inWorld({ hasKey: false }, (world) =>
      Effect.gen(function* () {
        const card = yield* install("calendar");
        expect(card).toMatchObject({
          isEnabled: true,
          needs: "Add your API key below.",
          state: "NeedsConnecting",
        });
        const quest = yield* startMission({ text: "Hello" });
        yield* untilIdle(quest.missionId);
        for (const name of names) expect(yield* toolsOf(quest.threadId)).not.toContain(name);
        world.vault.put("calendar", "API key", testSecret);
        yield* call({
          _tag: "SendMessage",
          delivery: null,
          requestId: crypto.randomUUID(),
          text: "Again",
          threadId: quest.threadId,
        });
        yield* untilReplies(quest.missionId, 2);
        for (const name of names) expect(yield* toolsOf(quest.threadId)).toContain(name);
      }),
    ),
  );

  it.live("hides a connector everywhere with the global switch off, even where a quest says On", () =>
    inWorld({}, () =>
      Effect.gen(function* () {
        yield* install("calendar");
        const quest = yield* startMission({ text: "Hello" });
        yield* untilIdle(quest.missionId);
        yield* switchOf("calendar", { _tag: "Quest", missionId: quest.missionId }, "On");
        yield* switchOf("calendar", { _tag: "Global" }, "Off");
        for (const name of names) expect(yield* toolsOf(quest.threadId)).not.toContain(name);
        const chronicler = yield* call({ _tag: "ReadGuildmaster", channelId: null });
        for (const name of names) expect(yield* toolsOf(chronicler.threadId)).not.toContain(name);
        yield* switchOf("calendar", { _tag: "Global" }, "On");
        for (const name of names) expect(yield* toolsOf(quest.threadId)).toContain(name);
      }),
    ),
  );

  it.live("resolves Inherit, On, Off and Reset for a quest, its errand, an outpost and the Borderlands", () =>
    inWorld({}, (world) =>
      Effect.gen(function* () {
        yield* install("calendar");
        const inOutpost = yield* questInOutpost(world.directory, "alpha");
        const other = yield* questInOutpost(world.directory, "beta");
        const free = yield* startMission({ text: "Hello" });
        yield* untilIdle(free.missionId);
        const has = (threadId: string) => toolsOf(threadId).pipe(Effect.map((all) => all.includes(names[0] as string)));

        // An outpost's Off reaches its quests and their errands, not other outposts or the Borderlands.
        yield* switchOf("calendar", { _tag: "Outpost", outpostId: inOutpost.outpostId }, "Off");
        const errand = yield* call({
          _tag: "OpenThread",
          effort: "default",
          model: "default",
          parentThreadId: inOutpost.threadId,
          requestId: crypto.randomUUID(),
          shouldStartAnyway: false,
          text: "Errand",
        });
        yield* untilIdle(inOutpost.missionId, errand.threadId);
        expect([
          yield* has(inOutpost.threadId),
          yield* has(errand.threadId),
          yield* has(other.threadId),
          yield* has(free.threadId),
        ]).toEqual([false, false, true, true]);

        // A quest's own On beats its outpost's Off, and Reset goes back to Inherit.
        yield* switchOf("calendar", { _tag: "Quest", missionId: inOutpost.missionId }, "On");
        expect([yield* has(inOutpost.threadId), yield* has(errand.threadId)]).toEqual([true, true]);
        yield* switchOf("calendar", { _tag: "Quest", missionId: inOutpost.missionId }, "Reset");
        expect(yield* has(inOutpost.threadId)).toBe(false);
        yield* switchOf("calendar", { _tag: "Outpost", outpostId: inOutpost.outpostId }, "Reset");
        expect(yield* has(inOutpost.threadId)).toBe(true);

        // The Borderlands' Off reaches a quest in no outpost and leaves a quest in an outpost that inherits alone.
        yield* switchOf("calendar", { _tag: "Borderlands", realmId: defaultRealmId }, "Off");
        expect([yield* has(free.threadId), yield* has(inOutpost.threadId), yield* has(other.threadId)]).toEqual([
          false,
          true,
          true,
        ]);
        // Chronicler follows the global switch alone.
        const chronicler = yield* call({ _tag: "ReadGuildmaster", channelId: null });
        expect(yield* has(chronicler.threadId)).toBe(true);
        const cards = yield* call({
          _tag: "ReadConnectorChoices",
          level: { _tag: "Borderlands", realmId: defaultRealmId },
        });
        expect(cards.find((card) => card.connectorId === "calendar")?.choice).toBe("Off");
      }),
    ),
  );

  it.live("keeps a moved quest's own choice and lets it inherit from its new placement", () =>
    inWorld({}, (world) =>
      Effect.gen(function* () {
        yield* install("calendar");
        const inOutpost = yield* questInOutpost(world.directory, "gamma");
        const target = yield* questInOutpost(world.directory, "delta");
        const has = (threadId: string) => toolsOf(threadId).pipe(Effect.map((all) => all.includes(names[0] as string)));
        yield* switchOf("calendar", { _tag: "Outpost", outpostId: target.outpostId }, "Off");
        yield* switchOf("calendar", { _tag: "Quest", missionId: inOutpost.missionId }, "Off");
        yield* switchOf("calendar", { _tag: "Quest", missionId: target.missionId }, "On");
        yield* call({ _tag: "MoveQuest", missionId: inOutpost.missionId, outpostId: target.outpostId });
        // Its own Off is kept through the move; the quest that said On stays On inside the outpost that says Off.
        expect(yield* has(inOutpost.threadId)).toBe(false);
        expect(yield* has(target.threadId)).toBe(true);
        yield* switchOf("calendar", { _tag: "Quest", missionId: inOutpost.missionId }, "Reset");
        // With no choice of its own it follows its new outpost's Off.
        expect(yield* has(inOutpost.threadId)).toBe(false);
        yield* call({ _tag: "MoveQuest", missionId: inOutpost.missionId, outpostId: null });
        expect(yield* has(inOutpost.threadId)).toBe(true);
      }),
    ),
  );

  it.live("forgets a deleted quest's choices, and keeps an outpost's through an archive", () =>
    inWorld({}, (world) =>
      Effect.gen(function* () {
        yield* install("calendar");
        const gone = yield* questInOutpost(world.directory, "epsilon");
        yield* switchOf("calendar", { _tag: "Quest", missionId: gone.missionId }, "Off");
        yield* switchOf("calendar", { _tag: "Outpost", outpostId: gone.outpostId }, "Off");
        const preview = yield* call({ _tag: "PreviewDeletion", threadId: gone.threadId });
        yield* call({ _tag: "DeleteThread", confirmation: preview.confirmation, threadId: gone.threadId });
        const rows = yield* choiceRows;
        expect(rows).toEqual([{ kind: "Outpost" }]);
        // A choice for a quest that does not exist is refused, not stored.
        const refused = yield* Effect.flip(switchOf("calendar", { _tag: "Quest", missionId: "nobody" }, "Off"));
        expect(refused.kind).toBe("NotFound");
      }),
    ),
  );

  it.live("keeps a tool switched off out of the thread's listing and the card's on switch, and brings it back on", () =>
    inWorld({}, () =>
      Effect.gen(function* () {
        yield* install("calendar");
        const quest = yield* startMission({ text: "Hello" });
        yield* untilIdle(quest.missionId);
        const card = yield* call({
          _tag: "SetConnectorTool",
          connectorId: "calendar",
          isOn: false,
          tool: "create-event",
        });
        expect(card.tools.find((tool) => tool.name === "create-event")).toMatchObject({ class: "Write", isOn: false });
        expect(card.tools.find((tool) => tool.name === "list-events")).toMatchObject({ class: "Read", isOn: true });
        expect(card.tools.find((tool) => tool.name === "mystery")).toMatchObject({ class: "Unclassified", isOn: true });
        expect(yield* toolsOf(quest.threadId)).not.toContain("calendar__create-event");
        expect(yield* toolsOf(quest.threadId)).toContain("calendar__list-events");
        yield* call({ _tag: "SetConnectorTool", connectorId: "calendar", isOn: true, tool: "create-event" });
        expect(yield* toolsOf(quest.threadId)).toContain("calendar__create-event");
        const refused = yield* Effect.flip(
          call({ _tag: "SetConnectorTool", connectorId: "calendar", isOn: false, tool: "not a tool" }),
        );
        expect(refused.kind).toBe("NotFound");
      }),
    ),
  );
});

const choiceRows = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  return yield* sql<{ kind: string }>`SELECT kind FROM connector_choices`;
});
