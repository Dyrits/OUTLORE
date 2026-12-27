import { WorkspaceId } from "@outlore/contracts";
import { describe, expect, it } from "vitest";
import { inboxMarkOf, inboxPreviewLineOf, openRowLabelOf } from "../../src/shell/inboxRowRules";

describe("the words an Inbox row shows", () => {
  it("reads Markdown as one plain line", () => {
    const preview = "## Done\n\n- **Merged** the [fix](https://example.com/a_(1)) in `totalOf`\n```ts\nround()\n```";
    expect(inboxPreviewLineOf({ preview })).toBe("Done Merged the fix in totalOf round()");
  });

  it("keeps the words around backticks written inside a sentence", () => {
    expect(inboxPreviewLineOf({ preview: "Run ```npm test``` before I push?" })).toBe("Run npm test before I push?");
    expect(inboxPreviewLineOf({ preview: "```rm -rf dist```" })).toBe("rm -rf dist");
  });

  it("leaves what code holds as it is written", () => {
    expect(inboxPreviewLineOf({ preview: "Delete `src/**/test.ts`?" })).toBe("Delete src/**/test.ts?");
    expect(inboxPreviewLineOf({ preview: "Run this:\n```sh\n# all of them\nrm a/**/b\n```\n**Now?**" })).toBe(
      "Run this: # all of them rm a/**/b Now?",
    );
    expect(inboxPreviewLineOf({ preview: "```\n- 2 ~~ 1" })).toBe("- 2 ~~ 1");
  });

  it("keeps a name written with underscores, and a year that ends a sentence", () => {
    expect(inboxPreviewLineOf({ preview: "Rename __init__.py?" })).toBe("Rename __init__.py?");
    expect(inboxPreviewLineOf({ preview: "2026. That is the year" })).toBe("2026. That is the year");
  });

  it("is null for a row with no words, and for an older host's row", () => {
    expect(inboxPreviewLineOf({ preview: null })).toBeNull();
    expect(inboxPreviewLineOf({ preview: "  \n " })).toBeNull();
    expect(inboxPreviewLineOf({})).toBeNull();
  });
});

describe("how an Inbox row is marked and left", () => {
  it("marks a failure and a missing folder apart from what waits on an answer, and unread apart from both", () => {
    expect((["Failure", "MissingFolder"] as const).map(inboxMarkOf)).toEqual(["Failed", "Failed"]);
    const waiting = ["BudgetHold", "ChatterHold", "Question", "Suggestion"] as const;
    expect(waiting.map(inboxMarkOf)).toEqual(["Attention", "Attention", "Attention", "Attention"]);
    expect(inboxMarkOf("Unread")).toBe("unread");
  });

  it("names the place the preview's button opens", () => {
    const outpostId = WorkspaceId.make("forge");
    expect(openRowLabelOf({ outpostId, targetKind: "Quest" })).toBe("Open quest");
    expect(openRowLabelOf({ outpostId, targetKind: "Errand" })).toBe("Open errand");
    expect(openRowLabelOf({ outpostId, targetKind: "Channel" })).toBe("Open Outpost");
    expect(openRowLabelOf({ outpostId: null, targetKind: "Channel" })).toBe("Open Borderlands");
  });
});
