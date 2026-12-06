import { type MissionId, Ritual as RitualSchema, type WorkspaceId } from "@outlore/contracts";
import { Schema } from "effect";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { ServiceClient } from "../../src/foundation/client";
import { RitualForm } from "../../src/rituals/ritualForm";
import { ritualFormKeyOf } from "../../src/rituals/ritualFormNavigation";
import { RitualFormScreen } from "../../src/rituals/ritualFormScreen";

// The form is drawn with react-native, which loads only on a device or in a browser; react-native-web renders the
// same tree to static markup, and the drawn shapes of the emblems are nothing this test reads.
vi.mock("react-native", async () => await import("react-native-web"));
vi.mock("react-native-svg", () => ({ default: () => null, Path: () => null }));

const client = {
  request: () => new Promise<never>(() => {}),
  subscribe: () => () => {},
} as unknown as ServiceClient;

// A saved Ritual with one fallback, as ReadRitual brings one back.
const ritual = Schema.decodeUnknownSync(RitualSchema)({
  fallbacks: [{ accountId: null, effort: "default", harness: "codex", model: "gpt-6" }],
  id: "rit_1",
  instruction: "Summarise the day.",
  isOn: false,
  isOutpostArchived: false,
  lastRunAt: null,
  lastRunState: null,
  missionId: "m_ritual",
  nextRunAt: null,
  originMissionId: null,
  primary: { accountId: null, effort: "high", harness: "claude", model: "claude-sonnet-5-5" },
  schedule: { _tag: "Daily", time: "07:00" },
  scope: [],
  threadId: "t_ritual",
  title: "Morning digest",
});

// Effects never run in static markup, so the service reads stay pending: the fields are what matters.
const count = (markup: string, text: string) => markup.split(text).length - 1;
const screenMarkupOf = (target: Parameters<typeof RitualFormScreen>[0]["target"]) =>
  renderToStaticMarkup(
    createElement(RitualFormScreen, {
      client,
      onClose: () => {},
      onOpened: () => {},
      target,
    }),
  );

describe("the Ritual form as the conversation area's own screen", () => {
  it("draws a new Ritual over the panes it covers, with a Back and the regular Companion selector", () => {
    const markup = screenMarkupOf({
      kind: "create",
      originMissionId: null,
      outpostId: null,
      outpostPath: null,
    });
    expect(markup).toContain("← Back");
    expect(markup).toContain("New Ritual");
    expect(count(markup, 'aria-label="Search models"')).toBe(1);
  });

  it("derives a new Ritual from the quest it is scheduled from, without choosing an outpost folder", () => {
    const markup = screenMarkupOf({
      kind: "create",
      originMissionId: "m_quest" as MissionId,
      outpostId: null,
      outpostPath: null,
    });
    expect(markup).toContain("This Ritual takes the outpost of the quest it is scheduled from.");
  });

  it("says which outpost a new Ritual starts in when that outpost has no folder to choose", () => {
    // The listing the form reads stays pending in static markup, so the sentence falls back to naming no outpost.
    const markup = screenMarkupOf({
      kind: "create",
      originMissionId: null,
      outpostId: "w_study" as WorkspaceId,
      outpostPath: null,
    });
    expect(markup).toContain("This Ritual starts in the outpost it was made in.");
  });

  it("gives every fallback the regular selector, too", () => {
    const markup = renderToStaticMarkup(
      createElement(RitualForm, { client, onCancel: () => {}, onDone: () => {}, ritual }),
    );
    expect(markup).toContain("Edit Ritual");
    expect(count(markup, 'aria-label="Search models"')).toBe(2);
    expect(markup).toContain("Save");
  });

  it("changes the form key when switching create targets so initial outpost and folder state reset", () => {
    const first = ritualFormKeyOf(null, {
      kind: "create",
      originMissionId: null,
      outpostId: "w_study" as WorkspaceId,
      outpostPath: null,
    });
    const second = ritualFormKeyOf(null, {
      kind: "create",
      originMissionId: null,
      outpostId: "w_garden" as WorkspaceId,
      outpostPath: null,
    });
    const folder = ritualFormKeyOf(null, {
      kind: "create",
      originMissionId: null,
      outpostId: null,
      outpostPath: "/repo/a",
    });
    const otherFolder = ritualFormKeyOf(null, {
      kind: "create",
      originMissionId: null,
      outpostId: null,
      outpostPath: "/repo/b",
    });
    const fromQuest = ritualFormKeyOf(null, {
      kind: "create",
      originMissionId: "m_quest" as MissionId,
      outpostId: null,
      outpostPath: null,
    });
    const edited = ritualFormKeyOf(ritual.id, null);
    expect(new Set([first, second, folder, otherFolder, fromQuest, edited]).size).toBe(6);
  });
});
