import { describe, expect, it } from "@effect/vitest";
import { type Choice, defaultRealmId } from "@outlore/contracts";
import { Effect } from "effect";
import { SqlClient } from "effect/sql";
import { gatherWakes } from "../../src/command/recordedWakes.ts";
import { threadInstructionsOf } from "../../src/harness/instructions.ts";
import {
  errandChoiceRefusalText,
  formatErrandChoicesMessage,
  redirectErrandChoices,
} from "../../src/work/errandQuestions.ts";
import { insertQuest } from "../../src/work/missions.ts";
import { openAside, openThreadByOwner } from "../../src/work/tree.ts";
import { withService } from "../fixtures/service.ts";

// Task 37: errand multiple-choice questions route to the parent quest, with fallbacks to the owner.

const defaultChoice = { effort: "Medium" as const, harness: "claude" as const, model: "Auto" as const };
const sampleChoices: ReadonlyArray<Choice> = [
  {
    allowsOther: false,
    header: "Format",
    multiple: false,
    options: [
      { description: "JSON output", label: "JSON" },
      { description: "YAML output", label: "YAML" },
    ],
    question: "Which format should I write?",
  },
];

describe("redirecting errand choice questions to the parent quest", () => {
  it("adds the no-owner-chat instruction for errands but not quests or asides", () => {
    const errandInstructions = threadInstructionsOf({
      isAside: false,
      parent: { id: "t-parent", title: "Quest" },
      threadId: "t-errand",
      title: "Errand",
    });
    expect(errandInstructions).toContain("You cannot talk to the owner. Ask your parent with send_thread_message.");

    const questInstructions = threadInstructionsOf({
      isAside: false,
      parent: null,
      threadId: "t-parent",
      title: "Quest",
    });
    expect(questInstructions).not.toContain("You cannot talk to the owner.");

    const asideInstructions = threadInstructionsOf({
      isAside: true,
      parent: { id: "t-parent", title: "Quest" },
      threadId: "t-aside",
      title: "Aside",
    });
    expect(asideInstructions).not.toContain("You cannot talk to the owner.");
  });

  it("formats the parent message with the errand title, options, and send_thread_message reply hint", () => {
    const formatted = formatErrandChoicesMessage("Build step", "t-9", sampleChoices);
    expect(formatted).toContain('Errand "Build step" asks:');
    expect(formatted).toContain(
      "- Which format should I write? (choose one) Options: JSON: JSON output; YAML: YAML output",
    );
    const multiple = formatErrandChoicesMessage("Build step", "t-9", [
      {
        allowsOther: true,
        header: "Format",
        multiple: true,
        options: [{ description: "", label: "A" }],
        question: "Which?",
      },
    ]);
    expect(multiple).toContain("(choose any number, or answer freely)");
    expect(formatted).toContain("Answer with send_thread_message to t-9.");
  });

  it.live(
    "sends an errand's choice question to its parent quest and wakes it, leaving quests and asides to ask the owner",
    () =>
      withService(
        Effect.gen(function* () {
          const sql = yield* SqlClient.SqlClient;
          const quest = yield* insertQuest(
            {
              firstMessage: "Start",
              outpost: null,
              realmId: defaultRealmId,
              shouldRememberChoices: false,
              shouldUseRealmCompanion: false,
              title: "Parent Quest",
            },
            defaultChoice,
            null,
          );
          const errand = yield* openThreadByOwner(quest.threadId, "Check format", defaultChoice, false);
          const aside = yield* openAside(quest.threadId, "Quick side note", "Side");

          // Quest and aside still ask the owner.
          expect((yield* redirectErrandChoices(quest.threadId, sampleChoices)).value._tag).toBe("AskOwner");
          expect((yield* redirectErrandChoices(aside.value.threadId, sampleChoices)).value._tag).toBe("AskOwner");

          // Errand redirects to parent quest.
          const { followUps: woken, value: redirected } = yield* gatherWakes(
            redirectErrandChoices(errand.value.threadId, sampleChoices),
          );
          expect(redirected.value).toEqual({ _tag: "Redirected", text: errandChoiceRefusalText });
          expect(woken.threadsToWake).toEqual([quest.threadId]);

          const parentMessages = yield* sql<{ senderKind: string; senderThreadId: string | null; text: string }>`
          SELECT sender_kind AS senderKind, sender_thread_id AS senderThreadId, text
          FROM messages WHERE thread_id = ${quest.threadId} AND sender_kind = 'thread'`;
          expect(parentMessages).toHaveLength(1);
          expect(parentMessages[0]?.senderThreadId).toBe(errand.value.threadId);
          expect(parentMessages[0]?.text).toContain("Which format should I write?");
        }),
      ),
  );

  it.live(
    "falls back to asking the owner when the parent is Failed, Stopped, Fulfilled, archived, or chatter-paused",
    () =>
      withService(
        Effect.gen(function* () {
          const sql = yield* SqlClient.SqlClient;
          const quest = yield* insertQuest(
            {
              firstMessage: "Start",
              outpost: null,
              realmId: defaultRealmId,
              shouldRememberChoices: false,
              shouldUseRealmCompanion: false,
              title: "Fallback Quest",
            },
            defaultChoice,
            null,
          );
          const errand = yield* openThreadByOwner(quest.threadId, "Errand", defaultChoice, false);

          for (const state of ["Failed", "Stopped", "Fulfilled"] as const) {
            yield* sql`UPDATE threads SET state = ${state} WHERE id = ${quest.threadId}`;
            expect((yield* redirectErrandChoices(errand.value.threadId, sampleChoices)).value._tag).toBe("AskOwner");
          }

          // Restore parent to Resting, then pause chatter between them.
          yield* sql`UPDATE threads SET state = 'Resting' WHERE id = ${quest.threadId}`;
          yield* sql`INSERT INTO chatter (first_id, second_id, count, pause_id)
          VALUES (${quest.threadId}, ${errand.value.threadId}, 6, 'pause-1')`;
          expect((yield* redirectErrandChoices(errand.value.threadId, sampleChoices)).value._tag).toBe("AskOwner");
        }),
      ),
  );
});
