import { describe, expect, it } from "@effect/vitest";
import { Effect } from "effect";
import { guildmaster } from "../fixtures/guildmaster.ts";
import { approveAll, idOf, loreEntryOf, save } from "../fixtures/lore.ts";
import { fixture, open, register, settle, start, tool } from "../fixtures/service.ts";

describe("searching lore as Chronicler", () => {
  it.live("reads every scope without granting other threads or changes the same reach", () => {
    const { directory, layer } = register(fixture());
    return Effect.gen(function* () {
      const chronicler = yield* guildmaster;
      const quest = yield* start("Quest", directory);
      yield* settle(quest.missionId, (detail) => detail.thread.state === "Resting");
      const outpostId = idOf(yield* save(quest.threadId, "Orchid outpost detail.", "workspace"));
      const questId = idOf(yield* save(quest.threadId, "Orchid quest detail.", "mission"));
      yield* save(quest.threadId, "Orchid global detail.", "global");
      yield* approveAll();
      const side = yield* open(quest.threadId, "Errand");
      yield* settle(quest.missionId, (detail) => detail.thread.state === "Resting", side.threadId);
      const sideId = idOf(yield* save(side.threadId, "Orchid errand detail.", "thread"));
      const other = yield* start("Other quest", null);
      yield* settle(other.missionId, (detail) => detail.thread.state === "Resting");
      const found = yield* tool(chronicler.threadId, "search_intel", { query: "orchid" });
      expect(found).toContain("Orchid outpost detail.");
      expect(found).toContain("Orchid quest detail.");
      expect(found).toContain("Orchid errand detail.");
      expect(found).toContain("Orchid global detail.");
      expect(found.indexOf("Orchid errand detail.")).toBeLessThan(found.indexOf("Orchid quest detail."));
      expect(found.indexOf("Orchid quest detail.")).toBeLessThan(found.indexOf("Orchid outpost detail."));
      expect(found.indexOf("Orchid outpost detail.")).toBeLessThan(found.indexOf("Orchid global detail."));
      const questOnly = yield* tool(chronicler.threadId, "search_intel", { query: "orchid", scope: "mission" });
      expect(questOnly).toContain("Orchid quest detail.");
      expect(questOnly).not.toContain("Orchid errand detail.");
      expect(yield* tool(chronicler.threadId, "search_intel", { ids: [outpostId, questId, sideId] })).toContain(
        "Orchid errand detail.",
      );
      expect(yield* tool(other.threadId, "search_intel", { ids: [outpostId, questId, sideId] })).toContain("No lore");
      const helper = yield* open(chronicler.threadId, "Chronicler helper");
      yield* settle(chronicler.missionId, (detail) => detail.thread.state === "Resting", helper.threadId);
      expect(yield* tool(helper.threadId, "search_intel", { ids: [questId] })).toContain("No lore");
      expect(yield* tool(chronicler.threadId, "update_intel", { id: questId, text: "Changed." })).toContain(
        "Not changed",
      );
      expect(yield* tool(chronicler.threadId, "forget_intel", { id: sideId })).toContain("Not deleted");
    }).pipe(Effect.provide(layer));
  });

  it.live("counts no use and wakes no dormant lore when it reads another scope", () => {
    const { directory, layer } = register(fixture());
    return Effect.gen(function* () {
      const chronicler = yield* guildmaster;
      const quest = yield* start("Quest", directory);
      yield* settle(quest.missionId, (detail) => detail.thread.state === "Resting");
      const questId = idOf(yield* save(quest.threadId, "Orchid quest detail.", "mission"));
      const before = yield* loreEntryOf(questId);
      expect(yield* tool(chronicler.threadId, "search_intel", { query: "orchid" })).toContain("Orchid quest detail.");
      expect(yield* tool(chronicler.threadId, "search_intel", { ids: [questId] })).toContain("Orchid quest detail.");
      const after = yield* loreEntryOf(questId);
      expect(after?.uses).toBe(0);
      expect(after).toMatchObject({ lastUsedAt: before?.lastUsedAt, state: before?.state });
    }).pipe(Effect.provide(layer));
  });
});
