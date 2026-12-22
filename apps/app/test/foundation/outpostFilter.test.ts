import { MissionSummary, type RitualCard } from "@outlore/contracts";
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import { inOutpostOf, questCountNoteOf } from "../../src/foundation/outpostFilter";

const usage = { cacheCreation: 0, cacheRead: 0, input: 0, output: 0 };
const template = Schema.decodeUnknownSync(MissionSummary)({
  budget: { limits: { cost: null, tokens: null }, spent: { cost: 0, tokens: 0 } },
  consumption: { earlierTurns: 0, estimated: 0, reported: 0, tokens: usage, turns: 0, unpricedTurns: 0 },
  harness: "claude",
  id: "template",
  isEmpty: false,
  isTitleByUser: false,
  lastActivityAt: 0,
  lastExchange: { owner: null, reply: null },
  model: "default",
  prompt: null,
  ritual: null,
  runningCount: 0,
  state: "Resting",
  threadCount: 1,
  title: "template",
  topThreadId: "top",
  usage,
  workspaceId: null,
  workspaceName: null,
});
const ritual = { isOn: true } as unknown as RitualCard;
const mission = (id: string, lastActivityAt: number, isRitual = false, workspaceId: string | null = null) =>
  ({
    ...template,
    id,
    lastActivityAt,
    ritual: isRitual ? ritual : null,
    workspaceId,
  }) as MissionSummary;
const idsOf = (missions: ReadonlyArray<MissionSummary>) => missions.map((each) => each.id as string);

describe("an outpost's missions of one kind", () => {
  it("leaves out the other kind and the other outposts", () => {
    const all = [mission("q", 1, false, "w1"), mission("r", 2, true, "w1"), mission("other", 3, false, "w2")];
    expect(idsOf(inOutpostOf(all, "w1", "Quest"))).toEqual(["q"]);
    expect(idsOf(inOutpostOf(all, "w1", "Ritual"))).toEqual(["r"]);
    expect(idsOf(inOutpostOf([mission("none", 1)], null, "Quest"))).toEqual(["none"]);
  });
});

describe("how many quests a place says it holds", () => {
  it("does not count a Ritual as a quest", () => {
    const all = [
      mission("q", 1, false, "w1"),
      mission("r", 2, true, "w1"),
      mission("loose", 3),
      mission("r2", 4, true),
    ];
    expect(questCountNoteOf(all, "w1")).toBe("1 quest");
    expect(questCountNoteOf(all, null)).toBe("1 quest");
    expect(questCountNoteOf([...all, mission("q2", 5, false, "w1")], "w1")).toBe("2 quests");
    expect(questCountNoteOf(all, "w2")).toBe("0 quests");
  });
});
