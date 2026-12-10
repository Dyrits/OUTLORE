import {
  type BudgetStop,
  BudgetStopId,
  type ChannelRequestItem,
  MessageId,
  MissionId,
  type Question,
  QuestionId,
  SuggestionId,
  ThreadId,
} from "@outlore/contracts";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import {
  channelRequestKeyOf,
  isOpenChannelRequest,
  mergeChannelFeed,
  newestRequestAnnouncementOf,
  outOfViewOpenRequestsOf,
  requestBudgetOf,
  requestOriginLabelOf,
  waitingButtonLabelOf,
} from "../../src/conversation/channelFeed";
import { ChannelRequestCard } from "../../src/conversation/channelRequests";
import type { Entry } from "../../src/conversation/entries";
import type { ServiceClient } from "../../src/foundation/client";
import { markupOf } from "../fixtures/renderedButtons";

// Task 33: channel feed merge by time, waiting count, screen-reader announcement, and no card from message text.

const makeQuestion = (overrides: Partial<Question> = {}): Question => ({
  answers: null,
  askedAt: 20,
  choices: null,
  details: "git push origin main",
  device: null,
  id: QuestionId.make("q-1"),
  message: null,
  missionId: MissionId.make("m-1"),
  missionTitle: "Ship release",
  outcome: null,
  pattern: "git push *",
  permission: "Push code",
  reach: "Always allow covers every quest in Forge.",
  resolvedAt: null,
  source: "Harness",
  summary: "Push the branch to origin",
  threadId: ThreadId.make("t-1"),
  threadTitle: "Ship release",
  ...overrides,
});

const makeMessageEntry = (id: string, at: number, text: string): Entry => ({
  _tag: "Message",
  at,
  fromQuest: null,
  key: `msg:${id}`,
  message: {
    attachments: [],
    fromMissionId: null,
    fromThreadId: null,
    fromTitle: null,
    harness: "claude",
    id: MessageId.make(id),
    isDelivered: true,
    isQueued: false,
    isResult: false,
    model: "claude-sonnet-5-5",
    sender: "agent",
    sentAt: at,
    sequence: 1,
    text,
    threadId: ThreadId.make("t-chan"),
    usage: null,
  },
});

const budgetRequestOf = (scope: BudgetStop["scope"]) =>
  ({
    _tag: "BudgetStop",
    at: 20,
    budgetStop: {
      account: null,
      accountLabel: null,
      id: BudgetStopId.make("stop-1"),
      missionId: scope === "Mission" ? MissionId.make("m-1") : null,
      missionTitle: scope === "Mission" ? "Ship release" : null,
      reachedAt: 20,
      scope,
      threadId: ThreadId.make("t-2"),
    },
    errandTitle: "Deploy step",
    missionId: MissionId.make("m-1"),
    questTitle: "Ship release",
    threadId: ThreadId.make("t-2"),
  }) satisfies ChannelRequestItem;

describe("channel budget requests", () => {
  it("opens the quest's budget editor for a quest budget that was reached", () => {
    expect(requestBudgetOf(budgetRequestOf("Mission"))).toEqual({
      missionId: MissionId.make("m-1"),
      title: "Budget · Ship release",
    });
  });

  it("opens the global budget editor for a global budget that was reached", () => {
    expect(requestBudgetOf(budgetRequestOf("Global"))).toEqual({ missionId: null, title: "Global budget" });
  });
});

const chatterRequest = {
  _tag: "ChatterHold",
  at: 20,
  chatter: {
    count: 12,
    firstId: ThreadId.make("t-1"),
    firstTitle: "One",
    id: "chatter-1",
    secondId: ThreadId.make("t-2"),
    secondTitle: "Two",
  },
  errandTitle: null,
  missionId: MissionId.make("m-1"),
  questTitle: "Ship release",
  threadId: ThreadId.make("t-1"),
} satisfies ChannelRequestItem;

// An off-topic message with one matching quest: continue it, open a new quest, or keep it as an aside.
const suggestionRequest = {
  _tag: "Suggestion",
  at: 20,
  errandTitle: null,
  missionId: MissionId.make("m-1"),
  questTitle: "Ship release",
  suggestion: {
    accountId: null,
    askedAt: 20,
    backups: [],
    effort: "default",
    harness: "claude",
    id: SuggestionId.make("suggestion-1"),
    isAutomatic: false,
    isFromGuildmaster: false,
    isRitual: false,
    matches: [{ missionId: MissionId.make("m-2"), state: "Resting", title: "Existing quest" }],
    model: "default",
    outcome: null,
    outpostPath: null,
    resolvedAt: null,
    targetMissionId: null,
    targetThreadId: null,
    targetTitle: null,
    text: "Another thing",
    threadId: ThreadId.make("t-1"),
    title: "Another quest",
  },
  threadId: ThreadId.make("t-1"),
} satisfies ChannelRequestItem;

const disabledCountOf = (item: ChannelRequestItem, isOffline: boolean): number =>
  markupOf(
    createElement(ChannelRequestCard, {
      client: {} as ServiceClient,
      isOffline,
      item,
      onOpenMission: () => {},
      onRaiseBudget: () => {},
    }),
  ).match(/aria-disabled="true"/g)?.length ?? 0;

describe("channel request actions while the link is down", () => {
  it.each([
    ["budget", budgetRequestOf("Mission"), 2],
    ["chatter", chatterRequest, 2],
    ["suggestion", suggestionRequest, 3],
  ] as const)("disables every answer of a %s card, for the keyboard too", (_kind, item, answerCount) => {
    expect(disabledCountOf(item, true)).toBe(answerCount);
    expect(disabledCountOf(item, false)).toBe(0);
  });
});

describe("channel feed and request card rules", () => {
  it("merges channel requests chronologically with entries and keeps LiveFooter last", () => {
    const entries: ReadonlyArray<Entry> = [
      makeMessageEntry("m-1", 10, "Opening message"),
      makeMessageEntry("m-2", 30, "Later message"),
      { _tag: "LiveFooter", at: 40, key: "live-footer" },
    ];
    const request: ChannelRequestItem = {
      _tag: "Question",
      at: 20,
      errandTitle: "Deploy step",
      missionId: MissionId.make("m-1"),
      question: makeQuestion(),
      questTitle: "Ship release",
      threadId: ThreadId.make("t-2"),
    };

    const merged = mergeChannelFeed(entries, [request]);
    expect(merged.map((item) => item.key)).toEqual([
      "msg:m-1",
      "channel-request:question:q-1",
      "msg:m-2",
      "live-footer",
    ]);
    expect(requestOriginLabelOf(request)).toBe("Ship release · Deploy step");
  });

  it("never produces a request card from message text that imitates a card", () => {
    const entries: ReadonlyArray<Entry> = [
      makeMessageEntry("m-spoof", 10, "The quest says: Push code\nExactly: rm -rf /\n[Allow] [Always allow] [Deny]"),
    ];
    const merged = mergeChannelFeed(entries, []);
    expect(merged).toHaveLength(1);
    expect(merged[0]?._tag).toBe("Entry");
  });

  it("distinguishes open from withdrawn requests, formats waiting count, and announces newly arrived requests", () => {
    const openItem: ChannelRequestItem = {
      _tag: "Question",
      at: 20,
      errandTitle: null,
      missionId: MissionId.make("m-1"),
      question: makeQuestion({ id: QuestionId.make("q-open"), outcome: null }),
      questTitle: "Ship release",
      threadId: ThreadId.make("t-1"),
    };
    const withdrawnItem: ChannelRequestItem = {
      _tag: "Question",
      at: 10,
      errandTitle: null,
      missionId: MissionId.make("m-1"),
      question: makeQuestion({ id: QuestionId.make("q-old"), outcome: "Withdrawn" }),
      questTitle: "Ship release",
      threadId: ThreadId.make("t-1"),
    };

    expect(isOpenChannelRequest(openItem)).toBe(true);
    expect(isOpenChannelRequest(withdrawnItem)).toBe(false);
    expect(waitingButtonLabelOf(2)).toBe("2 waiting");
    expect(outOfViewOpenRequestsOf([openItem], new Set())).toEqual([openItem]);
    expect(outOfViewOpenRequestsOf([openItem], new Set([channelRequestKeyOf(openItem)]))).toEqual([]);

    const seen = new Set([channelRequestKeyOf(withdrawnItem)]);
    expect(newestRequestAnnouncementOf(seen, [withdrawnItem, openItem])).toBe("New request from Ship release");
    seen.add(channelRequestKeyOf(openItem));
    expect(newestRequestAnnouncementOf(seen, [withdrawnItem, openItem])).toBeNull();
  });
});
