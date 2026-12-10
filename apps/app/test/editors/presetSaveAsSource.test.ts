import type { Tier } from "@outlore/contracts";
import { describe, expect, it } from "vitest";
import { createPresetSession, threadPresetKeys } from "../../src/editors/presetSession";

// A thread's presets are keyed by their own names, so a name the session locks a save under is one the owner can give.

const stackOf = (model: string): Tier => ({
  accountId: null,
  backups: [],
  effort: "default",
  harness: "claude",
  model,
});

describe("saving a preset that was made from no saved one", () => {
  it.each([
    ["a new companion", "__add__", undefined],
    ["the current companion", "current", "current"],
  ])("keeps the unsaved draft of a preset named like the lock of %s", async (_from, name, unsavedKey) => {
    const session = createPresetSession(threadPresetKeys);
    session.bind({ applied: null, send: () => Promise.resolve() });
    session.keep(name, stackOf("claude-haiku-4-5"), stackOf("claude-opus-5-5"));

    await session.saveAs("Copy", stackOf("claude-sonnet-5-5"), null, unsavedKey);

    expect(Object.keys(session.get().kept)).toEqual([name]);
  });
});
