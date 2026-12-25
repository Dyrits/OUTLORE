import { type Question, ThreadId } from "@outlore/contracts";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { QuestionCard } from "../../src/ui/questions";
import { connectHeldHost } from "../fixtures/heldHost";
import { buttonOf, mount, pressTwice, shows } from "../fixtures/mountedScreen";
import { press } from "../fixtures/standInPage";

// A question is answered once however fast its card is pressed again, and a refusal is shown.

const approval = {
  choices: null,
  details: "",
  id: "question",
  pattern: null,
  permission: null,
  summary: "Run the tests?",
  threadId: ThreadId.make("thread"),
} as unknown as Question;

const choiceQuestion = {
  ...approval,
  choices: [
    {
      allowsOther: false,
      header: "",
      multiple: false,
      options: [{ description: "", label: "Left" }],
      question: "Which way?",
    },
  ],
} as unknown as Question;

describe("answering a question", () => {
  it("answers an approval once, whichever button follows", async () => {
    const host = await connectHeldHost();
    const page = await mount(createElement(QuestionCard, { client: host.client, question: approval }));
    pressTwice(page, "Allow once");
    press(buttonOf(page, "Deny"));
    expect(host.sent()).toEqual(["AnswerQuestion"]);
    await host.refuseAll();
    expect(shows(page, "Not now.")).toBe(true);
  });

  it("answers a choice question once, whether sent or skipped", async () => {
    const host = await connectHeldHost();
    const page = await mount(createElement(QuestionCard, { client: host.client, question: choiceQuestion }));
    press(buttonOf(page, "Left"));
    pressTwice(page, "Send");
    press(buttonOf(page, "Skip"));
    expect(host.sent()).toEqual(["AnswerChoices"]);
    await host.refuseAll();
    expect(shows(page, "Not now.")).toBe(true);
  });
});
