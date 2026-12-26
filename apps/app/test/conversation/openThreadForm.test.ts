import { ThreadView } from "@outlore/contracts";
import { Schema } from "effect";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { OpenThreadForm } from "../../src/conversation/threadTree";
import type { ServiceClient } from "../../src/foundation/client";

// The composer is a boundary of its own, and its own module reaches the device's attachments and dictation; only
// that it stays mounted with its accessory matters here.
vi.mock("../../src/ui/controls", () => ({
  Composer: (props: { accessory?: ReactNode }) => createElement("composer", null, props.accessory),
}));
vi.mock("../../src/lore/lore", () => ({ LoreScreen: () => "lore" }));

const client = {
  request: () => new Promise<never>(() => {}),
  subscribe: () => () => {},
} as unknown as ServiceClient;

const parent = Schema.decodeUnknownSync(ThreadView)({
  accountId: null,
  accountLabel: "Signed in",
  actions: { canOpenBeneath: true, canResume: false, canStop: false, isInTurn: false },
  blocker: null,
  depth: 0,
  effort: "high",
  failure: null,
  harness: "claude",
  id: "th_parent",
  model: "claude-haiku-4-5",
  ownCopy: null,
  parentId: null,
  state: "Resting",
  title: "A quest",
  turnHarness: null,
  turnModel: null,
  waitingCount: 0,
  workspace: null,
});

const markupOf = (isSelected: boolean) =>
  renderToStaticMarkup(
    createElement(OpenThreadForm, {
      client,
      companions: { isSelected, onOpen: () => {} },
      onOpened: () => {},
      parent,
    }),
  );

describe("rendering a new errand's draft in the Companions tab", () => {
  it("draws its own compact Companion button beside the full panel while the Companions tab is selected", () => {
    const markup = markupOf(true);
    // The full CompanionPanel renders the model search; each compact button's name ends in "Companion (model)".
    expect(markup).toContain('aria-label="Search models"');
    expect(markup).toContain("Haiku 4.5");
    expect(markup).toContain("<composer");
    expect(markup.match(/aria-label="[^"]*Companion \(model\)"/g) ?? []).toHaveLength(2);
    expect(markup.match(/aria-expanded="true" aria-label="[^"]*Companion \(model\)"/g) ?? []).toHaveLength(2);
  });

  it("keeps only the composer's single unselected Companion button in the Missives tab", () => {
    const markup = markupOf(false);
    expect(markup).not.toContain('aria-label="Search models"');
    expect(markup).toContain("Haiku 4.5");
    expect(markup).toContain("<composer");
    expect(markup.match(/aria-label="[^"]*Companion \(model\)"/g) ?? []).toHaveLength(1);
    expect(markup.match(/aria-expanded="false"/g) ?? []).toHaveLength(1);
  });
});
