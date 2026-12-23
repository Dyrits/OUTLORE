import { join } from "node:path";
import { describe, expect, it } from "@effect/vitest";
import { Effect } from "effect";
import { SqlClient } from "effect/sql";
import { approvedCall } from "../fixtures/guildmaster.ts";
import { listBoard, makeRealm } from "../fixtures/realms.ts";
import { call, codexBackup } from "../fixtures/service.ts";
import { setUp } from "../fixtures/workspaces.ts";

// A Ritual from the host's Chronicler conversation in a named Outpost (realm-workspaces, Quests and Outposts): it is in the
// Outpost's Realm and takes that Realm's Companions, whatever Realm the conversation itself is filed under.

const preset = {
  accountId: null,
  backups: [codexBackup],
  effort: "high",
  harness: "claude",
  model: "claude-opus-5-5",
} as const;

describe("creating a Ritual from the channel of an Outpost of another Realm", () => {
  it.live("puts the Ritual in the Outpost's Realm, on that Realm's preset for the tier", () => {
    const { home, layer } = setUp();
    return Effect.gen(function* () {
      const sql = yield* SqlClient.SqlClient;
      const pro = yield* makeRealm("Pro");
      yield* call({
        _tag: "UpdateRealm",
        presets: { custom: [{ name: "Balanced", stack: preset }], tierNames: {} },
        realmId: pro.id,
      });
      yield* call({ _tag: "CreateOutpost", name: "work", path: join(home, "app"), realmId: pro.id });
      const [outpost] = (yield* listBoard()).workspaces.filter(({ name }) => name === "work");
      if (outpost === undefined) return yield* Effect.die("Missing outpost");
      const channel = yield* call({ _tag: "ReadGuildmaster", channelId: outpost.id });
      const reply = yield* approvedCall(channel, "create_ritual", {
        instruction: "Say hello",
        schedule: { _tag: "Hourly", hours: 1 },
        tier: "Balanced",
        title: "Digest",
      });
      expect(reply).toContain('Created the Ritual "Digest"');
      const [ritual] = yield* call({ _tag: "ListRituals" });
      expect(ritual?.primary).toMatchObject({ harness: "claude", model: "claude-opus-5-5" });
      const [quest] = yield* sql<{ realmId: string }>`
        SELECT realm_id AS realmId FROM missions WHERE id = ${ritual?.missionId ?? ""}`;
      expect(quest?.realmId).toBe(pro.id);
    }).pipe(Effect.provide(layer));
  });
});
