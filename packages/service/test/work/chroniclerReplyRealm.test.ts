import { describe, expect, it } from "@effect/vitest";
import { defaultRealmId, type MessageId, type RealmId } from "@outlore/contracts";
import { Effect } from "effect";
import { guildmaster, isIdle, say } from "../fixtures/guildmaster.ts";
import { makeRealm } from "../fixtures/realms.ts";
import { call, read, settle } from "../fixtures/service.ts";
import { setUp } from "../fixtures/workspaces.ts";

// A Reply in the host's Chronicler conversation opens its quest where the owner is (realm-workspaces, What belongs to a Realm).

/** Writes to Chronicler and returns the identifier of the owner's message once Chronicler is done with it. */
const messageToChronicler = Effect.gen(function* () {
  const chronicler = yield* guildmaster;
  yield* say(chronicler.threadId, "Hello");
  const chat = yield* settle(chronicler.missionId, isIdle);
  const message = chat.messages.find((candidate) => candidate.sender === "user");
  if (message === undefined) return yield* Effect.die("Missing Chronicler message");
  return message.id;
});

/** Replies to a message from the Realm the owner is in, with the Chronicle's chosen outpost folder if any. */
const replyFrom = (messageId: MessageId, realmId: RealmId | null, outpostPath: string | null = null) =>
  call({
    _tag: "ReplyToMessage",
    effort: "default",
    messageId,
    model: "default",
    ...(outpostPath === null ? {} : { outpostPath }),
    ...(realmId === null ? {} : { realmId }),
    requestId: crypto.randomUUID(),
  });

const realmOfQuest = (missionId: Parameters<typeof read>[0]) =>
  read(missionId).pipe(Effect.map((detail) => detail.mission.realmId));

describe("replying to Chronicler from a Realm", () => {
  it.live("opens the quest in the default Realm when no Realm is named", () => {
    const { layer } = setUp();
    return Effect.gen(function* () {
      yield* makeRealm("Pro");
      const quest = yield* replyFrom(yield* messageToChronicler, null);
      expect(yield* realmOfQuest(quest.missionId)).toBe(defaultRealmId);
    }).pipe(Effect.provide(layer));
  });
});
