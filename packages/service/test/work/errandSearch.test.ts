import { describe, expect, it } from "@effect/vitest";
import { defaultRealmId } from "@outlore/contracts";
import { Effect } from "effect";
import { SqlClient } from "effect/sql";
import { searchErrands } from "../../src/work/errandSearch.ts";
import { withService } from "../fixtures/service.ts";
import { makeWorkRealm, seedErrand, seedOutpost, seedQuest } from "./realmFeedSeeds.ts";

const renameErrand = Effect.fnUntraced(function* (id: string, title: string) {
  const sql = yield* SqlClient.SqlClient;
  yield* sql`UPDATE threads SET title = ${title} WHERE id = ${id}`;
});

describe("searching a Realm's errands by name", () => {
  it.effect("finds an errand whose title holds the text, ignoring case, with its quest and Outpost", () =>
    withService(
      Effect.gen(function* () {
        yield* seedOutpost("w-garden", "garden", defaultRealmId);
        yield* seedQuest("m-1", defaultRealmId, { outpostId: "w-garden" });
        yield* seedErrand("e-1", "m-1", { outpostId: "w-garden", state: "Attention" });
        yield* renameErrand("e-1", "Draft the Changelog");
        const matches = yield* searchErrands(defaultRealmId, "changelog");
        expect(matches).toEqual([
          {
            missionId: "m-1",
            outpostId: "w-garden",
            outpostName: "garden",
            questTitle: "Quest m-1",
            state: "Attention",
            threadId: "e-1",
            title: "Draft the Changelog",
          },
        ]);
      }),
    ),
  );

  it.effect("finds nothing for a blank search", () =>
    withService(
      Effect.gen(function* () {
        yield* seedQuest("m-1", defaultRealmId);
        yield* seedErrand("e-1", "m-1");
        expect(yield* searchErrands(defaultRealmId, "   ")).toEqual([]);
      }),
    ),
  );

  it.effect("never returns a quest's top thread, only its errands", () =>
    withService(
      Effect.gen(function* () {
        yield* seedQuest("m-1", defaultRealmId);
        expect(yield* searchErrands(defaultRealmId, "Quest m-1")).toEqual([]);
      }),
    ),
  );

  it.effect("leaves out another Realm's errands", () =>
    withService(
      Effect.gen(function* () {
        const work = yield* makeWorkRealm;
        yield* seedQuest("m-work", work.id);
        yield* seedErrand("e-work", "m-work");
        yield* seedQuest("m-home", defaultRealmId);
        yield* seedErrand("e-home", "m-home");
        const matches = yield* searchErrands(defaultRealmId, "Errand");
        expect(matches.map((match) => match.threadId)).toEqual(["e-home"]);
      }),
    ),
  );

  it.effect("leaves out archived errands and errands of an archived quest, and keeps a done quest's", () =>
    withService(
      Effect.gen(function* () {
        yield* seedQuest("m-open", defaultRealmId);
        yield* seedErrand("e-archived", "m-open", { archivedAt: 5 });
        yield* seedErrand("e-shown", "m-open");
        yield* seedQuest("m-done", defaultRealmId, { ending: "Fulfilled" });
        yield* seedErrand("e-of-done", "m-done");
        yield* seedQuest("m-archived", defaultRealmId, { ending: "Archived" });
        yield* seedErrand("e-of-archived", "m-archived");
        const matches = yield* searchErrands(defaultRealmId, "Errand");
        expect(matches.map((match) => match.threadId).sort()).toEqual(["e-of-done", "e-shown"]);
      }),
    ),
  );

  it.effect("treats percent and underscore in the text as plain characters", () =>
    withService(
      Effect.gen(function* () {
        yield* seedQuest("m-1", defaultRealmId);
        yield* seedErrand("e-1", "m-1");
        yield* seedErrand("e-2", "m-1");
        yield* renameErrand("e-2", "Cut 50% of costs");
        const matches = yield* searchErrands(defaultRealmId, "50%");
        expect(matches.map((match) => match.threadId)).toEqual(["e-2"]);
      }),
    ),
  );
});
