import { type InboxRow, MissionId, QuestionId, ThreadId } from "@outlore/contracts";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { ServiceClient } from "../../src/foundation/client";
import { ThemeProvider } from "../../src/foundation/theme";
import { InboxPreview } from "../../src/shell/inboxPreview";
import { connectHost, noop, prime } from "../fixtures/columnHostFixtures";

const rowOf = (overrides: Partial<InboxRow>): InboxRow => ({
  at: 100,
  count: 1,
  kind: "Question",
  messageId: null,
  missionId: MissionId.make("calm"),
  outpostId: null,
  questionId: QuestionId.make("q1"),
  suggestionId: null,
  targetKind: "Quest",
  threadId: ThreadId.make("top-calm"),
  title: "Quest calm",
  ...overrides,
});

const previewOf = (client: ServiceClient, row: InboxRow) =>
  renderToStaticMarkup(
    createElement(
      ThemeProvider,
      null,
      createElement(InboxPreview, {
        client,
        onOpenMission: noop,
        onOpenRow: noop,
        onOpenThread: noop,
        outpostName: "Outpost A",
        row,
      }),
    ),
  );

describe("previewing an Inbox row's conversation", () => {
  it("draws a quest's own conversation with the Open quest button of its header", async () => {
    const { client } = await connectHost();
    await prime(client, [
      { _tag: "ReadMission", missionId: MissionId.make("calm"), threadId: null },
      { _tag: "ReadMission", missionId: MissionId.make("calm"), threadId: ThreadId.make("top-calm") },
      { _tag: "ReadThreadAnchors", threadId: ThreadId.make("top-calm") },
    ]);
    const markup = previewOf(client, rowOf({}));
    expect(markup).toContain("Quest calm");
    expect(markup).toContain(">Open quest<");
    client.close();
  });

  it("draws an errand's conversation by its own thread, not its quest's", async () => {
    const { client } = await connectHost();
    await prime(client, [
      {
        _tag: "ReadMission",
        missionId: MissionId.make("calm"),
        threadId: ThreadId.make("errand-one"),
      },
      { _tag: "ReadThreadAnchors", threadId: ThreadId.make("errand-one") },
    ]);
    const markup = previewOf(
      client,
      rowOf({ targetKind: "Errand", threadId: ThreadId.make("errand-one"), title: "Errand one" }),
    );
    expect(markup).toContain("Errand one");
    expect(markup).toContain(">Open errand<");
    client.close();
  });
});
