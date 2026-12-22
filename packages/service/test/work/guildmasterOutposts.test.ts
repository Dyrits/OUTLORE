import { join } from "node:path";
import { describe, expect, it } from "@effect/vitest";
import type { MissionId, ThreadId } from "@outlore/contracts";
import { Effect } from "effect";
import { afterEach } from "vitest";
import { approvedCall, guildmaster, isIdle, lastAgentText, listed, say, startIdle } from "../fixtures/guildmaster.ts";
import { fixture, settle, tool } from "../fixtures/service.ts";
import { folderIn } from "./guildmasterHelpers.ts";

const fixtures: ReturnType<typeof fixture>[] = [];
const setup = () => {
  const value = fixture();
  fixtures.push(value);
  return value;
};
afterEach(() => {
  for (const value of fixtures.splice(0)) value.remove();
});

describe("managing outposts at the owner's request", () => {
  const manage = (place: { missionId: MissionId; threadId: ThreadId }, name: string, args: object) =>
    approvedCall(place, name, args);
  const outposts = Effect.map(listed, (list) => list.workspaces);

  it.live("makes no outpost outside a turn, where nobody can be asked", () =>
    Effect.gen(function* () {
      const place = yield* guildmaster;
      const refused = yield* tool(place.threadId, "create_outpost", { name: "Ideas" });
      expect(refused).toContain("Not done");
      expect(yield* outposts).toHaveLength(0);
    }).pipe(Effect.provide(setup().layer)),
  );

  it.live("makes an outpost tied to no folder", () =>
    Effect.gen(function* () {
      const place = yield* guildmaster;
      yield* manage(place, "create_outpost", { name: "Ideas" });
      expect((yield* outposts).map((outpost) => [outpost.name, outpost.path])).toEqual([["ideas", null]]);
    }).pipe(Effect.provide(setup().layer)),
  );

  it.live("makes an outpost tied to a folder", () => {
    const { directory, layer } = setup();
    return Effect.gen(function* () {
      const place = yield* guildmaster;
      const folder = folderIn(directory, "shop");
      yield* manage(place, "create_outpost", { folder, name: "Shop" });
      expect((yield* outposts).map((outpost) => [outpost.name, outpost.path])).toEqual([["shop", folder]]);
    }).pipe(Effect.provide(layer));
  });

  it.live("allows a confirmed duplicate name, but refuses a folder that already has an outpost", () => {
    const { directory, layer } = setup();
    return Effect.gen(function* () {
      const place = yield* guildmaster;
      const folder = folderIn(directory, "shop");
      yield* manage(place, "create_outpost", { folder, name: "Shop" });
      const sameName = yield* manage(place, "create_outpost", { name: "shop" });
      expect(sameName).toContain('Made the outpost "shop"');
      const sameFolder = yield* manage(place, "create_outpost", { folder, name: "Store" });
      expect(sameFolder).toContain("already belongs to an outpost");
      expect((yield* outposts).map((outpost) => outpost.name).sort()).toEqual(["shop", "shop"]);
    }).pipe(Effect.provide(layer));
  });

  it.live("refuses a folder that does not exist, and makes no outpost", () => {
    const { directory, layer } = setup();
    return Effect.gen(function* () {
      const place = yield* guildmaster;
      const folder = join(directory, "nowhere");
      const refused = yield* manage(place, "create_outpost", { folder, name: "Ghost" });
      expect(refused).toContain("Not done: No folder at");
      expect(yield* outposts).toHaveLength(0);
    }).pipe(Effect.provide(layer));
  });

  it.live("renames an outpost found by its name, whatever the case", () =>
    Effect.gen(function* () {
      const place = yield* guildmaster;
      yield* manage(place, "create_outpost", { name: "Ideas" });
      yield* manage(place, "rename_outpost", { name: "Notions", outpost: "ideas" });
      expect((yield* outposts).map((outpost) => outpost.name)).toEqual(["notions"]);
    }).pipe(Effect.provide(setup().layer)),
  );

  it.live("refuses an unknown outpost but allows a confirmed duplicate rename", () =>
    Effect.gen(function* () {
      const place = yield* guildmaster;
      yield* manage(place, "create_outpost", { name: "Ideas" });
      yield* manage(place, "create_outpost", { name: "Notions" });
      const unknown = yield* manage(place, "rename_outpost", { name: "X", outpost: "nowhere" });
      expect(unknown).toContain('no outpost "nowhere"');
      const duplicate = yield* manage(place, "rename_outpost", {
        name: "NOTIONS",
        outpost: "Ideas",
      });
      expect(duplicate).toContain('to "notions"');
      expect((yield* outposts).map((outpost) => outpost.name).sort()).toEqual(["notions", "notions"]);
    }).pipe(Effect.provide(setup().layer)),
  );

  it.live("asks the owner nothing about an outpost action the tool would refuse, and says why", () => {
    const { directory, layer } = setup();
    return Effect.gen(function* () {
      const place = yield* guildmaster;
      const folder = folderIn(directory, "shop");
      yield* manage(place, "create_outpost", { folder, name: "Shop" });
      yield* manage(place, "create_outpost", { name: "Notions" });
      const refusals: ReadonlyArray<readonly [string, object, string]> = [
        ["create_outpost", { folder, name: "Store" }, "already belongs to an outpost"],
        ["rename_outpost", { name: "Anything", outpost: "nowhere" }, 'no outpost "nowhere"'],
      ];
      for (const [name, args, reason] of refusals) {
        // Escaped so the owner's message never names the target: a question would be the only way to authorize it.
        yield* say(
          place.threadId,
          `What is it about?\ncall ${name} ${JSON.stringify(args).replaceAll(" ", "\\u0020")}`,
        );
        const detail = yield* settle(
          place.missionId,
          (detail) => isIdle(detail) || detail.questions.some((question) => question.outcome === null),
          place.threadId,
        );
        expect(
          detail.questions.filter((question) => question.outcome === null),
          name,
        ).toEqual([]);
        expect(lastAgentText(detail), name).toContain(reason);
      }
      expect((yield* outposts).map((outpost) => outpost.name).sort()).toEqual(["notions", "shop"]);
    }).pipe(Effect.provide(layer));
  });

  it.live("keeps the outpost tools to Chronicler: a quest's thread is refused", () =>
    Effect.gen(function* () {
      const quest = yield* startIdle("Some quest");
      expect(yield* tool(quest.threadId, "create_outpost", { name: "Mine" })).toContain("Only the assistant");
      expect(yield* tool(quest.threadId, "rename_outpost", { name: "Mine", outpost: "Notions" })).toContain(
        "Only the assistant",
      );
    }).pipe(Effect.provide(setup().layer)),
  );
});
