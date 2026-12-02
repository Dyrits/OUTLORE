import { describe, expect, it } from "@effect/vitest";
import { Effect } from "effect";
import { call, withService } from "../fixtures/service.ts";

const names = call({ _tag: "ListMissions", isArchived: false, search: null, state: null, workspaceId: null }).pipe(
  Effect.map((view) => view.workspaces.map((outpost) => outpost.name)),
);

describe("ordering outposts", () => {
  it.live("lists outposts by name until the owner orders them, then in that order, new outposts last", () =>
    withService(
      Effect.gen(function* () {
        for (const name of ["Beta", "Alpha", "Gamma"]) yield* call({ _tag: "CreateOutpost", name, path: null });
        expect(yield* names).toEqual(["alpha", "beta", "gamma"]);
        const outposts = (yield* call({
          _tag: "ListMissions",
          isArchived: false,
          search: null,
          state: null,
          workspaceId: null,
        })).workspaces;
        const id = (name: string) => outposts.find((outpost) => outpost.name === name)?.id;
        const gamma = id("gamma");
        const alpha = id("alpha");
        if (gamma === undefined || alpha === undefined) return yield* Effect.die("Missing outpost");
        yield* call({ _tag: "ReorderOutposts", workspaceIds: [gamma, alpha] });
        expect(yield* names).toEqual(["gamma", "alpha", "beta"]);
        yield* call({ _tag: "CreateOutpost", name: "Aardvark", path: null });
        expect(yield* names).toEqual(["gamma", "alpha", "beta", "aardvark"]);
      }),
    ),
  );

  it.live("refuses an unknown outpost and leaves the order as it was", () =>
    withService(
      Effect.gen(function* () {
        yield* call({ _tag: "CreateOutpost", name: "Alpha", path: null });
        const failure = yield* Effect.flip(call({ _tag: "ReorderOutposts", workspaceIds: ["missing" as never] }));
        expect(failure.kind).toBe("InvalidInput");
        expect(yield* names).toEqual(["alpha"]);
      }),
    ),
  );
});
