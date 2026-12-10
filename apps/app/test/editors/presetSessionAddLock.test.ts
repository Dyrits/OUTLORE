import type { Tier } from "@outlore/contracts";
import { describe, expect, it } from "vitest";
import { addLockKey, createPresetSession, sendPresetEdit, threadPresetKeys } from "../../src/editors/presetSession";

const stackOf = (model: string): Tier => ({
  accountId: null,
  backups: [],
  effort: "medium",
  harness: "claude",
  model,
});

const fakeClient = () => ({ request: () => Promise.resolve() });

describe("separating the Add lock key from a preset's source draft key", () => {
  it("keeps the draft of a preset named __add__ when Add a companion saves a new preset", async () => {
    const session = createPresetSession(threadPresetKeys);
    session.bind({ applied: null, send: sendPresetEdit(fakeClient()) });

    const saved = stackOf("claude-haiku-4-5");
    const edited = stackOf("claude-sonnet-5-5");
    session.keep(addLockKey, saved, edited);

    session.startAdd();
    await session.saveAs("Separate", stackOf("claude-opus-5-5"));

    expect(session.get().kept).toEqual({ [addLockKey]: { editedFrom: saved, value: edited } });
  });

  it("still clears the kept draft of an actual preset named __add__ when saving a copy from it", async () => {
    const session = createPresetSession(threadPresetKeys);
    session.bind({ applied: null, send: sendPresetEdit(fakeClient()) });

    const saved = stackOf("claude-haiku-4-5");
    const edited = stackOf("claude-sonnet-5-5");
    session.keep(addLockKey, saved, edited);

    await session.saveAs("Copy", edited, addLockKey);

    expect(session.get().kept).toEqual({});
  });
});
