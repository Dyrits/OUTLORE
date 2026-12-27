import { type InboxRow, MissionId, ThreadId } from "@outlore/contracts";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ThemeProvider } from "../../src/foundation/theme";
import { InboxRowView } from "../../src/shell/inboxRowView";

const noop = () => {};

const row: InboxRow = {
  at: 100,
  count: 3,
  kind: "Unread",
  messageId: null,
  missionId: MissionId.make("calm"),
  outpostId: null,
  questionId: null,
  suggestionId: null,
  targetKind: "Quest",
  threadId: ThreadId.make("top-calm"),
  title: "Quest calm",
};

const markupOf = (given: InboxRow) =>
  renderToStaticMarkup(
    createElement(
      ThemeProvider,
      null,
      createElement(InboxRowView, { isFirst: true, now: 100, onPress: noop, outpostName: "Forge", row: given }),
    ),
  );

/** The pieces of text a row draws, without its accessible name. */
const textsOf = (markup: string) => [...markup.matchAll(/>([^<>]+)</g)].map((match) => match[1]);

describe("the line of an Inbox row", () => {
  it("says what the row carries, with the unread count beside it", () => {
    expect(textsOf(markupOf({ ...row, preview: "Shortlist ready" }))).toEqual([
      "Quest calm",
      "Shortlist ready",
      "Forge",
      "now",
      "3",
    ]);
  });

  it("says why an older host's row waits, once", () => {
    expect(textsOf(markupOf(row))).toEqual(["Quest calm", "3 new", "Forge", "now"]);
  });
});
