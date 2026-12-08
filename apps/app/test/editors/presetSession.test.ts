import type { Request, Tier } from "@outlore/contracts";
import { describe, expect, it } from "vitest";
import {
  addLockKey,
  createPresetSession,
  type PresetKeys,
  sendPresetEdit,
  threadPresetKeys,
} from "../../src/editors/presetSession";

const stackOf = (model: string, backups: Tier["backups"] = []): Tier => ({
  accountId: null,
  backups,
  effort: "default",
  harness: "claude",
  model,
});

const deferred = <Result = void>() => {
  let resolve!: (value: Result) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<Result>((done, fail) => {
    resolve = done;
    reject = fail;
  });
  return { promise, reject, resolve };
};

const fakeClient = (responder?: (request: Request) => Promise<unknown>) => {
  const sent: Request[] = [];
  return {
    request: (request: Request) => {
      sent.push(request);
      return responder === undefined ? Promise.resolve() : responder(request);
    },
    sent,
  };
};

type WorkshopKey = "Default" | "Light" | "Balanced" | "Heavy" | `custom:${string}`;
const workshopKeys: PresetKeys<WorkshopKey> = {
  added: (name) => `custom:${name}`,
  home: "Default",
  renamed: (key, nextName) => (key.startsWith("custom:") ? `custom:${nextName}` : key),
};

describe("sending Companion preset edits", () => {
  it("sends Add, SetStack, Rename, and Delete through one ChangeCompanionPreset seam", async () => {
    const client = fakeClient();
    const session = createPresetSession(workshopKeys);
    session.bind({ applied: null, send: sendPresetEdit(client) });
    const draft = stackOf("claude-sonnet-5-5");

    await session.saveAs("Fast", draft);
    await session.overwrite("custom:Fast", "Fast", stackOf("claude-opus-5-5"));
    await session.rename("custom:Fast", "Fast", "Swift");
    await session.remove("custom:Swift", "Swift");

    expect(client.sent).toEqual([
      { _tag: "ChangeCompanionPreset", edit: { _tag: "Add", name: "Fast", stack: draft } },
      { _tag: "ChangeCompanionPreset", edit: { _tag: "SetStack", name: "Fast", stack: stackOf("claude-opus-5-5") } },
      { _tag: "ChangeCompanionPreset", edit: { _tag: "Rename", name: "Fast", nextName: "Swift" } },
      { _tag: "ChangeCompanionPreset", edit: { _tag: "Delete", name: "Swift" } },
    ]);
  });
});

describe("renamed preset focus and kept drafts (bee30b59)", () => {
  it("moves focus and the kept unsaved chain to the new key when a custom preset is renamed", async () => {
    const client = fakeClient();
    const session = createPresetSession(workshopKeys);
    session.bind({ applied: null, send: sendPresetEdit(client) });
    const saved = stackOf("claude-sonnet-5-5");
    const edited = stackOf("claude-opus-5-5");

    session.select("custom:Mine");
    session.keep("custom:Mine", saved, edited);
    await session.rename("custom:Mine", "Mine", "Renamed");

    expect(session.get().selected).toBe("custom:Renamed");
    expect(session.liveDrafts((key) => (key === "custom:Renamed" ? saved : null))).toEqual({
      "custom:Renamed": edited,
    });
  });

  it("keeps a built-in tier's focus key when it is renamed", async () => {
    const client = fakeClient();
    const session = createPresetSession(workshopKeys);
    session.bind({ applied: null, send: sendPresetEdit(client) });

    session.select("Light");
    await session.rename("Light", "Light", "Lighter");

    expect(session.get().selected).toBe("Light");
  });

  it("drops a preset's kept draft when the preset is deleted", async () => {
    const client = fakeClient();
    const session = createPresetSession(workshopKeys);
    session.bind({ applied: null, send: sendPresetEdit(client) });
    const saved = stackOf("claude-sonnet-5-5");

    session.select("custom:Mine");
    session.keep("custom:Mine", saved, stackOf("claude-opus-5-5"));
    await session.remove("custom:Mine", "Mine");

    expect(session.get().kept).toEqual({});
  });
});

describe("save lock and open draft across pending Save as new and Rename (e469ba7b)", () => {
  it("keeps a preset locked while a save is in flight and moves the lock across a rename", async () => {
    const saveGate = deferred();
    const client = fakeClient((request) =>
      request._tag === "ChangeCompanionPreset" && request.edit._tag === "SetStack"
        ? saveGate.promise
        : Promise.resolve(),
    );
    const session = createPresetSession(workshopKeys);
    session.bind({ applied: null, send: sendPresetEdit(client) });
    session.select("custom:Old");

    const pendingSave = session.overwrite("custom:Old", "Old", stackOf("claude-opus-5-5"));
    expect(session.isSaving("custom:Old")).toBe(true);
    // A second save on the same locked preset is ignored while the first is in flight.
    await session.overwrite("custom:Old", "Old", stackOf("claude-haiku-4-5"));
    expect(client.sent).toHaveLength(1);

    await session.rename("custom:Old", "Old", "New");
    expect(session.isSaving("custom:Old")).toBe(false);
    expect(session.isSaving("custom:New")).toBe(true);

    saveGate.resolve();
    await pendingSave;
    expect(session.isSaving("custom:New")).toBe(false);
  });

  it("releases the save lock when a save fails", async () => {
    const saveGate = deferred();
    const client = fakeClient(() => saveGate.promise);
    const session = createPresetSession(workshopKeys);
    session.bind({ applied: null, send: sendPresetEdit(client) });

    const pending = session.saveAs("Broken", stackOf("claude-opus-5-5"), addLockKey);
    expect(session.isSaving(addLockKey)).toBe(true);
    saveGate.reject(new Error("Name already taken"));
    await expect(pending).rejects.toThrow("Name already taken");
    expect(session.isSaving(addLockKey)).toBe(false);
  });

  it("leaves an open add draft intact when a pending Save as new or Rename settles", async () => {
    const addGate = deferred();
    const renameGate = deferred();
    const client = fakeClient((request) => {
      if (request._tag === "ChangeCompanionPreset" && request.edit._tag === "Add") return addGate.promise;
      if (request._tag === "ChangeCompanionPreset" && request.edit._tag === "Rename") return renameGate.promise;
      return Promise.resolve();
    });
    const session = createPresetSession(workshopKeys);
    session.bind({ applied: null, send: sendPresetEdit(client) });
    const seed = stackOf("claude-sonnet-5-5");

    session.select("custom:Old");
    const pendingAdd = session.saveAs("Copy", stackOf("claude-opus-5-5"), "custom:Old");
    const pendingRename = session.rename("custom:Old", "Old", "Renamed");
    session.startAdd(seed);

    addGate.resolve();
    renameGate.resolve();
    await Promise.all([pendingAdd, pendingRename]);

    expect(session.get().isAdding).toBe(true);
    expect(session.get().addDraft).toEqual(seed);
  });
});

describe("the source preset's draft across Save as new", () => {
  const saved = stackOf("claude-sonnet-5-5");
  const edited = stackOf("claude-opus-5-5");

  /** A session showing an edited preset, whose Save as new and Rename each wait to be let through. */
  const editedSession = () => {
    const addGate = deferred();
    const renameGate = deferred();
    const client = fakeClient((request) => {
      if (request._tag !== "ChangeCompanionPreset") return Promise.resolve();
      return request.edit._tag === "Add" ? addGate.promise : renameGate.promise;
    });
    const session = createPresetSession(workshopKeys);
    session.bind({ applied: null, send: sendPresetEdit(client) });
    session.select("custom:Old");
    session.keep("custom:Old", saved, edited);
    return { addGate, renameGate, session };
  };

  it("drops it once the new preset is saved, wherever the owner has gone by then", async () => {
    const { addGate, session } = editedSession();

    const pendingAdd = session.saveAs("Copy", edited, "custom:Old");
    session.select("Light");
    addGate.resolve();
    await pendingAdd;

    expect(session.get().kept).toEqual({});
  });

  it("drops it under the new name when the preset's rename settles first", async () => {
    const { addGate, renameGate, session } = editedSession();

    const pendingAdd = session.saveAs("Copy", edited, "custom:Old");
    const pendingRename = session.rename("custom:Old", "Old", "Renamed");
    renameGate.resolve();
    await pendingRename;
    addGate.resolve();
    await pendingAdd;

    expect(session.get().kept).toEqual({});
    expect(session.get().selected).toBe("custom:Copy");
  });

  it("drops it when the save settles before the rename", async () => {
    const { addGate, renameGate, session } = editedSession();

    const pendingAdd = session.saveAs("Copy", edited, "custom:Old");
    const pendingRename = session.rename("custom:Old", "Old", "Renamed");
    addGate.resolve();
    await pendingAdd;
    renameGate.resolve();
    await pendingRename;

    expect(session.get().kept).toEqual({});
  });

  it("keeps it when the new preset is refused", async () => {
    const { addGate, session } = editedSession();

    const pendingAdd = session.saveAs("Copy", edited, "custom:Old");
    addGate.reject(new Error("Name already taken"));
    await expect(pendingAdd).rejects.toThrow("Name already taken");

    expect(session.get().kept).toEqual({ "custom:Old": { editedFrom: saved, value: edited } });
  });
});

describe("stale thread handover when selection changes during a save (d3b8c635)", () => {
  it("hands over the saved stack when the preset is still selected", async () => {
    const client = fakeClient();
    const applied: Array<{ name: string; stack: Tier }> = [];
    const session = createPresetSession(threadPresetKeys);
    session.bind({ applied: (preset) => applied.push(preset), send: sendPresetEdit(client) });
    const edited = stackOf("claude-sonnet-5-5");

    session.follow("Heavy");
    await session.overwrite("Heavy", "Heavy", edited);

    expect(applied).toEqual([{ name: "Heavy", stack: edited }]);
  });

  it("hands over a newly saved preset and leaves add mode when still adding", async () => {
    const client = fakeClient();
    const applied: Array<{ name: string; stack: Tier }> = [];
    const session = createPresetSession(threadPresetKeys);
    session.bind({ applied: (preset) => applied.push(preset), send: sendPresetEdit(client) });
    const created = stackOf("claude-sonnet-5-5");

    session.startAdd();
    await session.saveAs("Fast", created, addLockKey);

    expect(session.get().isAdding).toBe(false);
    expect(session.get().selected).toBe("Fast");
    expect(applied).toEqual([{ name: "Fast", stack: created }]);
  });

  it("skips handover when another preset was selected during Overwrite, even before the host updates", async () => {
    const gate = deferred();
    const client = fakeClient(() => gate.promise);
    const applied: Array<{ name: string; stack: Tier }> = [];
    const session = createPresetSession(threadPresetKeys);
    session.bind({ applied: (preset) => applied.push(preset), send: sendPresetEdit(client) });

    session.follow("Heavy");
    const pending = session.overwrite("Heavy", "Heavy", stackOf("claude-sonnet-5-5"));
    session.select("Light");
    // A re-render while ChangeThreadRunner is still in flight reports the old followed preset again.
    session.follow("Heavy");

    gate.resolve();
    await pending;

    expect(applied).toEqual([]);
  });

  it("skips handover and keeps add mode closed when another preset was selected during Save as new", async () => {
    const gate = deferred();
    const client = fakeClient(() => gate.promise);
    const applied: Array<{ name: string; stack: Tier }> = [];
    const session = createPresetSession(threadPresetKeys);
    session.bind({ applied: (preset) => applied.push(preset), send: sendPresetEdit(client) });

    session.startAdd();
    const pending = session.saveAs("Fast", stackOf("claude-sonnet-5-5"), addLockKey);
    session.select("Light");

    gate.resolve();
    await pending;

    expect(session.get().isAdding).toBe(false);
    expect(session.get().selected).toBe("Light");
    expect(applied).toEqual([]);
  });

  it("still hands over an Overwrite when the same preset is renamed while the save is pending", async () => {
    const saveGate = deferred();
    const client = fakeClient((request) =>
      request._tag === "ChangeCompanionPreset" && request.edit._tag === "SetStack"
        ? saveGate.promise
        : Promise.resolve(),
    );
    const applied: Array<{ name: string; stack: Tier }> = [];
    const session = createPresetSession(threadPresetKeys);
    session.bind({ applied: (preset) => applied.push(preset), send: sendPresetEdit(client) });
    session.select("Heavy");

    const stack = stackOf("claude-sonnet-5-5");
    const overwriting = session.overwrite("Heavy", "Heavy", stack);
    await session.rename("Heavy", "Heavy", "Heavier");
    expect(session.get().selected).toBe("Heavier");
    saveGate.resolve();
    await overwriting;
    expect(applied).toEqual([{ name: "Heavy", stack }]);
  });

  it("does not hand over an Overwrite when another preset is renamed, or the renamed one was left", async () => {
    let saveGate = deferred();
    const client = fakeClient((request) =>
      request._tag === "ChangeCompanionPreset" && request.edit._tag === "SetStack"
        ? saveGate.promise
        : Promise.resolve(),
    );
    const applied: Array<{ name: string; stack: Tier }> = [];
    const session = createPresetSession(threadPresetKeys);
    session.bind({ applied: (preset) => applied.push(preset), send: sendPresetEdit(client) });
    session.select("Heavy");

    const overwriting = session.overwrite("Heavy", "Heavy", stackOf("claude-sonnet-5-5"));
    await session.rename("Light", "Light", "Lighter");
    saveGate.resolve();
    await overwriting;
    expect(applied).toEqual([]);

    saveGate = deferred();
    const leaving = session.overwrite("Lighter", "Lighter", stackOf("claude-haiku-4-5"));
    await session.rename("Lighter", "Lighter", "Lightest");
    session.select("Balanced");
    saveGate.resolve();
    await leaving;
    expect(applied).toEqual([]);
  });

  it("skips handover when the host switched presets externally or the tab unmounted before save settled", async () => {
    const externalGate = deferred();
    const unmountGate = deferred();
    let calls = 0;
    const client = fakeClient(() => {
      calls += 1;
      return calls === 1 ? externalGate.promise : unmountGate.promise;
    });
    const applied: Array<{ name: string; stack: Tier }> = [];
    const session = createPresetSession(threadPresetKeys);
    const detach = session.attach();
    session.bind({ applied: (preset) => applied.push(preset), send: sendPresetEdit(client) });

    session.follow("Heavy");
    const externalPending = session.overwrite("Heavy", "Heavy", stackOf("claude-sonnet-5-5"));
    session.follow("Light");
    externalGate.resolve();
    await externalPending;
    expect(applied).toEqual([]);

    const unmountPending = session.overwrite("Light", "Light", stackOf("claude-haiku-4-5"));
    detach();
    unmountGate.resolve();
    await unmountPending;
    expect(applied).toEqual([]);
  });
});
