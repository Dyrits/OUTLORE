import { describe, expect, it } from "@effect/vitest";
import { defaultRealmId, defaultRealmTheme, RealmId } from "@outlore/contracts";
import { Effect } from "effect";
import { SqlClient } from "effect/sql";
import { createRealm, listRealms, readDefaultRealmId, reorderRealms, updateRealm } from "../../src/work/realms.ts";
import { makeRealm } from "../fixtures/realms.ts";
import { withService } from "../fixtures/service.ts";

describe("creating a Realm", () => {
  it.effect("starts with the seeded Iskios Realm only", () =>
    withService(
      Effect.gen(function* () {
        const realms = yield* listRealms;
        expect(realms.map((realm) => ({ id: realm.id, name: realm.name }))).toEqual([
          { id: defaultRealmId, name: "Iskios" },
        ]);
      }),
    ),
  );

  it.effect("appends the new Realm after the existing ones", () =>
    withService(
      Effect.gen(function* () {
        const pro = yield* makeRealm("Pro");
        expect(pro.position).toBe(1);
        expect((yield* listRealms).map((realm) => realm.id)).toEqual([defaultRealmId, pro.id]);
      }),
    ),
  );

  it.effect("refuses a name an active Realm already uses, whatever its case", () =>
    withService(
      Effect.gen(function* () {
        yield* makeRealm("Pro");
        const failure = yield* makeRealm("pro").pipe(Effect.flip);
        expect(failure.message).toContain("already exists");
      }),
    ),
  );
});

describe("updating a Realm", () => {
  it.effect("keeps the fields the update leaves out", () =>
    withService(
      Effect.gen(function* () {
        const pro = yield* makeRealm("Pro");
        const updated = yield* updateRealm({ _tag: "UpdateRealm", look: "Light", realmId: pro.id });
        expect({ look: updated.look, name: updated.name, theme: updated.theme }).toEqual({
          look: "Light",
          name: "Pro",
          theme: pro.theme,
        });
      }),
    ),
  );

  it.effect("applies an update that requires the seeded appearance while the Realm still has it", () =>
    withService(
      Effect.gen(function* () {
        const adopted = yield* updateRealm({
          _tag: "UpdateRealm",
          look: "Dark",
          realmId: defaultRealmId,
          shouldRequireSeededAppearance: true,
        });
        expect(adopted.look).toBe("Dark");
      }),
    ),
  );

  it.effect("keeps an appearance chosen since over an update that requires the seeded one", () =>
    withService(
      Effect.gen(function* () {
        yield* updateRealm({ _tag: "UpdateRealm", look: "Light", realmId: defaultRealmId });
        const kept = yield* updateRealm({
          _tag: "UpdateRealm",
          look: "Dark",
          realmId: defaultRealmId,
          shouldRequireSeededAppearance: true,
          theme: { _tag: "Classic", name: "One" },
        });
        expect({ look: kept.look, theme: kept.theme }).toEqual({ look: "Light", theme: defaultRealmTheme });
      }),
    ),
  );

  it.effect("refuses a new name another active Realm uses", () =>
    withService(
      Effect.gen(function* () {
        const pro = yield* makeRealm("Pro");
        const failure = yield* updateRealm({ _tag: "UpdateRealm", name: "iskios", realmId: pro.id }).pipe(Effect.flip);
        expect(failure.message).toContain("already exists");
      }),
    ),
  );

  it.effect("reads a corrupt stored theme as the default theme", () =>
    withService(
      Effect.gen(function* () {
        const sql = yield* SqlClient.SqlClient;
        const pro = yield* makeRealm("Pro");
        yield* sql`UPDATE realms SET theme_json = 'not json', presets_json = '{', default_companion_json = '[]' WHERE id = ${pro.id}`;
        const [read] = (yield* listRealms).filter((realm) => realm.id === pro.id);
        expect({ companion: read?.defaultCompanion, presets: read?.presets, theme: read?.theme }).toEqual({
          companion: null,
          presets: null,
          theme: defaultRealmTheme,
        });
      }),
    ),
  );
});

describe("reordering Realms", () => {
  it.effect("puts the given Realms first and keeps the others after them in their order", () =>
    withService(
      Effect.gen(function* () {
        const pro = yield* makeRealm("Pro");
        const play = yield* makeRealm("Play");
        yield* reorderRealms([play.id]);
        expect((yield* listRealms).map((realm) => realm.id)).toEqual([play.id, defaultRealmId, pro.id]);
      }),
    ),
  );

  it.effect("refuses a Realm that is not active", () =>
    withService(
      Effect.gen(function* () {
        const failure = yield* reorderRealms([defaultRealmId, RealmId.make("missing")]).pipe(Effect.flip);
        expect(failure.message).toContain("not found");
      }),
    ),
  );

  it.effect("refuses an identifier given twice", () =>
    withService(
      Effect.gen(function* () {
        const failure = yield* reorderRealms([defaultRealmId, defaultRealmId]).pipe(Effect.flip);
        expect(failure.message).toContain("cannot repeat");
      }),
    ),
  );
});

describe("reading the default Realm", () => {
  it.effect("is Iskios while Iskios is active", () =>
    withService(
      Effect.gen(function* () {
        yield* makeRealm("Pro");
        expect(yield* readDefaultRealmId).toBe(defaultRealmId);
      }),
    ),
  );

  it.effect("is the first active Realm once Iskios is archived", () =>
    withService(
      Effect.gen(function* () {
        const sql = yield* SqlClient.SqlClient;
        const pro = yield* makeRealm("Pro");
        yield* sql`UPDATE realms SET archived_at = 1 WHERE id = ${defaultRealmId}`;
        expect(yield* readDefaultRealmId).toBe(pro.id);
      }),
    ),
  );

  it.effect("fails when no Realm is active", () =>
    withService(
      Effect.gen(function* () {
        const sql = yield* SqlClient.SqlClient;
        yield* sql`UPDATE realms SET archived_at = 1`;
        const failure = yield* readDefaultRealmId.pipe(Effect.flip);
        expect(failure).toMatchObject({ kind: "NotFound" });
      }),
    ),
  );
});

describe("naming a Realm", () => {
  it.effect("trims the name it stores", () =>
    withService(
      Effect.gen(function* () {
        const made = yield* createRealm({
          _tag: "CreateRealm",
          crest: { number: 90 },
          look: "System",
          name: "  Spaced  ",
          theme: { _tag: "Classic", name: "One" },
        });
        expect(made.name).toBe("Spaced");
      }),
    ),
  );
});

describe("choosing a Realm's Crest", () => {
  it.effect("seeds Iskios with Crest 6", () =>
    withService(
      Effect.gen(function* () {
        expect((yield* listRealms).map((realm) => realm.crest)).toEqual([{ number: 6 }]);
      }),
    ),
  );

  it.effect("stores the Crest number a Realm is created with and the one it changes to", () =>
    withService(
      Effect.gen(function* () {
        const made = yield* createRealm({
          _tag: "CreateRealm",
          crest: { number: 412 },
          look: "System",
          name: "Heraldry",
          theme: { _tag: "Classic", name: "Flexoki" },
        });
        expect(made.crest).toEqual({ number: 412 });
        const changed = yield* updateRealm({ _tag: "UpdateRealm", crest: { number: 7 }, realmId: made.id });
        expect(changed.crest).toEqual({ number: 7 });
        expect(changed.theme).toEqual({ _tag: "Classic", name: "Flexoki" });
      }),
    ),
  );
});
