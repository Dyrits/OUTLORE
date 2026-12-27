import { MessageId, MissionId, type MissionSummary, type QuestAnswer } from "@outlore/contracts";
import { describe, expect, it } from "vitest";
import {
  isQuestAnswerMessage,
  questAnswerHeaderOf,
  sendAnswersSwitchOf,
} from "../../src/conversation/questAnswerRules";

// Task 31: quest answer header formatting and the per-quest "Send answers to the Outpost" switch rules.

describe("quest answer header and switch rules", () => {
  it("formats a plain quest answer header without a follow-up excerpt", () => {
    const answer: QuestAnswer = {
      answers: null,
      missionId: MissionId.make("m-1"),
      title: "Fix deploy",
    };
    expect(questAnswerHeaderOf(answer)).toEqual({
      followUp: null,
      missionId: MissionId.make("m-1"),
      title: "Fix deploy",
    });
  });

  it("formats a follow-up quest answer header with its excerpt and target message id", () => {
    const answer: QuestAnswer = {
      answers: { excerpt: "Check the logs too", messageId: MessageId.make("msg-9") },
      missionId: MissionId.make("m-1"),
      title: "Fix deploy",
    };
    expect(questAnswerHeaderOf(answer)).toEqual({
      followUp: {
        excerpt: "Check the logs too",
        label: ' · answers "Check the logs too"',
        messageId: MessageId.make("msg-9"),
      },
      missionId: MissionId.make("m-1"),
      title: "Fix deploy",
    });
  });

  it("names what an excerpt mentions in place of its token", () => {
    const mentionables = [{ detail: null, id: "q-1", kind: "quest", trail: ["Fix checkout"] }] as const;
    const excerptOfHeader = (excerpt: string, known: typeof mentionables | null = mentionables) =>
      questAnswerHeaderOf(
        {
          answers: { excerpt, messageId: MessageId.make("msg-9") },
          missionId: MissionId.make("m-1"),
          title: "Release",
        },
        known,
      ).followUp?.excerpt;
    expect(excerptOfHeader("#quest:q-1 is it ready?")).toBe("Fix checkout is it ready?");
    expect(excerptOfHeader("#quest:q-1 is it ready?", null)).toBe("quest is it ready?");
    expect(excerptOfHeader("Is #quest:gone ready?")).toBe("Is quest no longer open ready?");
    // A token the excerpt's length limit cut names nothing, so only its kind is said.
    expect(excerptOfHeader("Compare with #quest:q…")).toBe("Compare with quest…");
    // Cut inside the token's first word, what is left of it goes.
    expect(excerptOfHeader("Compare with #side-qu…")).toBe("Compare with …");
    expect(excerptOfHeader("Compare with #outpost:…")).toBe("Compare with …");
    expect(excerptOfHeader("Ticket #release…")).toBe("Ticket #release…");
    // A "#" inside a word starts no token, and an ellipsis the owner typed cuts no known reference.
    expect(excerptOfHeader("Compare C#…")).toBe("Compare C#…");
    expect(excerptOfHeader("Compare #quest:q-1… next?")).toBe("Compare Fix checkout… next?");
    expect(excerptOfHeader("Compare #quest:q-1…")).toBe("Compare Fix checkout…");
    expect(excerptOfHeader("Is #quest:gone… ready?")).toBe("Is quest no longer open… ready?");
  });

  it("identifies quest answer messages and derives the per-quest switch visibility and default", () => {
    expect(isQuestAnswerMessage({})).toBe(false);
    expect(isQuestAnswerMessage({ questAnswer: null })).toBe(false);
    expect(
      isQuestAnswerMessage({
        questAnswer: { answers: null, missionId: MissionId.make("m-1"), title: "Quest" },
      }),
    ).toBe(true);

    const openQuest: Pick<MissionSummary, "isAnsweringChannel" | "ritual" | "state"> = {
      ritual: null,
      state: "Resting",
    };
    expect(sendAnswersSwitchOf(openQuest)).toEqual({
      isOn: true,
      isVisible: true,
      label: "Send answers to the Outpost",
    });
    expect(sendAnswersSwitchOf({ ...openQuest, isAnsweringChannel: false })).toEqual({
      isOn: false,
      isVisible: true,
      label: "Send answers to the Outpost",
    });
    expect(sendAnswersSwitchOf({ ...openQuest, state: "Archived" }).isVisible).toBe(false);
  });
});
