import { describe, expect, it } from "@effect/vitest";
import { mentionTokenOf } from "@outlore/contracts";
import { Effect } from "effect";
import { afterEach } from "vitest";
import { guildmaster, lastAgentText, say, startIdle } from "../fixtures/guildmaster.ts";
import { call, fixture, send, settle } from "../fixtures/service.ts";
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

describe("carrying an outpost chosen for a message", () => {
  it.live("composes the owner's text, mention, outpost, and viewing context in one message", () => {
    const { directory, layer } = setup();
    return Effect.gen(function* () {
      const folder = folderIn(directory, "app");
      const target = yield* startIdle("Existing work", folder);
      const place = yield* guildmaster;
      const text = `Compare ${mentionTokenOf({ id: target.missionId, kind: "quest" })}`;
      yield* call({
        _tag: "SendMessage",
        delivery: null,
        outpostPath: folder,
        requestId: crypto.randomUUID(),
        text,
        threadId: place.threadId,
        viewing: { missionId: target.missionId, screen: "Quest" },
      });
      const detail = yield* settle(place.missionId, (value) => lastAgentText(value).includes(text), place.threadId);
      const reply = lastAgentText(detail);
      expect(reply).toContain(text);
      expect(reply).toContain(`top thread id ${target.threadId}`);
      expect(reply).toContain(`The owner chose the outpost "app" (${folder})`);
      expect(reply).toContain(`the quest "Existing work" (id ${target.missionId}) open`);
      expect(detail.messages.find((message) => message.sender === "user")?.text).toBe(text);
    }).pipe(Effect.provide(layer));
  });

  it.live("reaches the Guildmaster's turn with the message, and is kept on it", () => {
    const { directory, layer } = setup();
    return Effect.gen(function* () {
      const folder = folderIn(directory, "app");
      yield* startIdle("Existing work", folder);
      const place = yield* guildmaster;
      yield* say(place.threadId, "Fix the login bug", folder);
      const detail = yield* settle(place.missionId, (detail) => lastAgentText(detail) !== "", place.threadId);
      expect(lastAgentText(detail)).toContain("Fix the login bug");
      expect(lastAgentText(detail)).toContain(`The owner chose the outpost "app" (${folder})`);
    }).pipe(Effect.provide(layer));
  });
});

// A plain owner message to a quest still carries no outpost note.
describe("carrying no outpost note in an ordinary quest", () => {
  it.live("is not told about outposts in its messages", () =>
    Effect.gen(function* () {
      const quest = yield* startIdle("Hello there");
      yield* send(quest.threadId, "Another message");
      const detail = yield* settle(quest.missionId, (detail) => lastAgentText(detail).includes("Another message"));
      expect(lastAgentText(detail)).not.toContain("The owner chose the outpost");
    }).pipe(Effect.provide(setup().layer)),
  );
});
