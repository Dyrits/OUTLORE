import { symlinkSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "@effect/vitest";
import { AccountId, RealmId, type Tier } from "@outlore/contracts";
import { Effect } from "effect";
import { SqlClient } from "effect/sql";
import { makeRealm } from "../fixtures/realms.ts";
import { call, startMission, withService } from "../fixtures/service.ts";
import { setUp } from "../fixtures/workspaces.ts";

// What a start is checked against when the Realm's default Companion replaces the request's (realm-workspaces, Realms):
// the Companion that starts the quest is the one judged, and the unused one of the request is not.

const makeRealmOn = (defaultCompanion: Tier) =>
  Effect.gen(function* () {
    const realm = yield* makeRealm("Pro");
    yield* call({ _tag: "UpdateRealm", defaultCompanion, realmId: realm.id });
    return realm.id;
  });

const blind: Tier = { accountId: null, backups: [], effort: "default", harness: "pi", model: "default" };
const codex: Tier = { accountId: null, backups: [], effort: "default", harness: "codex", model: "gpt-5" };
const gif = Buffer.concat([Buffer.from("GIF89a"), Buffer.alloc(20)]).toString("base64");

describe("checking a start against the Realm's default Companion", () => {
  it.live("judges images by the Realm's Companion when the Outpost's folder is reached through a link", () => {
    const { home, layer } = setUp();
    return Effect.gen(function* () {
      const realmId = yield* makeRealmOn(blind);
      yield* call({ _tag: "CreateOutpost", name: "work", path: join(home, "app"), realmId });
      symlinkSync(join(home, "app"), join(home, "alias"));
      const image = yield* call({ _tag: "AddAttachment", data: gif, name: "shot.gif" });
      const failure = yield* startMission({
        attachmentIds: [image.id],
        isCompanionChosen: false,
        text: "Look",
        workspacePath: join(home, "alias"),
      }).pipe(Effect.flip);
      expect(failure.message).toContain("cannot read images");
    }).pipe(Effect.provide(layer));
  });

  it.live("starts on the Realm's Companion without requiring the account of the unused request", () =>
    withService(
      Effect.gen(function* () {
        const sql = yield* SqlClient.SqlClient;
        const realmId = yield* makeRealmOn(codex);
        const started = yield* startMission({
          accountId: AccountId.make("gone"),
          isCompanionChosen: false,
          realmId,
          text: "Hello",
        });
        const [thread] = yield* sql<{ accountId: string | null; harness: string }>`
          SELECT account_id AS accountId, harness FROM threads WHERE id = ${started.threadId}`;
        expect(thread).toEqual({ accountId: null, harness: "codex" });
        expect((yield* call({ _tag: "ReadStartChoices" })).accountId).toBe(null);
      }),
    ),
  );

  it.live("still refuses an unknown account the owner chose", () =>
    withService(
      Effect.gen(function* () {
        const realmId = yield* makeRealmOn(codex);
        const failure = yield* startMission({ accountId: AccountId.make("gone"), realmId, text: "Hello" }).pipe(
          Effect.flip,
        );
        expect(failure.message).toContain("account");
      }),
    ),
  );

  it.live("refuses a Realm the quest cannot go in before judging its text", () =>
    withService(
      Effect.gen(function* () {
        const failure = yield* startMission({
          isCompanionChosen: false,
          realmId: RealmId.make("no-such-realm"),
          text: "",
        }).pipe(Effect.flip);
        expect(failure.message).toContain("Realm no-such-realm not found");
      }),
    ),
  );
});
