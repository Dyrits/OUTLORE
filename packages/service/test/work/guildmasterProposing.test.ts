import { describe, expect, it } from "@effect/vitest";
import { Effect } from "effect";
import { afterEach } from "vitest";
import { threadTools, toolListing } from "../../src/work/threadTools.ts";
import { guildmaster, listed, startIdle } from "../fixtures/guildmaster.ts";
import { fixture, read, tool } from "../fixtures/service.ts";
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

describe("proposing a quest", () => {
  const _twoOutposts = () => {
    const { directory, layer } = setup();
    return {
      directory,
      layer,
      prepare: Effect.gen(function* () {
        const shop = folderIn(directory, "shop");
        const app = folderIn(directory, "app");
        yield* startIdle("Existing", shop);
        yield* startIdle("Other", app);
        return { app, place: yield* guildmaster, shop };
      }),
    };
  };

  it.live("has no tool to open a quest by itself, only the card", () =>
    Effect.gen(function* () {
      expect(Object.keys(threadTools)).not.toContain("open_mission");
      expect(toolListing.map((listed) => listed.name)).not.toContain("open_mission");
      const place = yield* guildmaster;
      yield* tool(place.threadId, "open_mission", { request: "Do something" });
      expect((yield* listed).missions).toHaveLength(0);
    }).pipe(Effect.provide(setup().layer)),
  );

  it.live("opens no thread beneath itself", () =>
    Effect.gen(function* () {
      const place = yield* guildmaster;
      const refused = yield* tool(place.threadId, "open_thread", { request: "Split this up" });
      expect(refused).toContain("opens no threads");
      expect((yield* read(place.missionId)).threads).toHaveLength(1);
    }).pipe(Effect.provide(setup().layer)),
  );
});
