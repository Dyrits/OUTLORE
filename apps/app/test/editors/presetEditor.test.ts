import type { Tier } from "@outlore/contracts";
import type { ReactElement } from "react";
import { describe, expect, it, vi } from "vitest";
import { ThreadPresetCard } from "../../src/editors/presetEditor";
import type { PresetChoice } from "../../src/foundation/companionPickerProps";

// The card renders react-native views; mocking keeps the unit test focused on its save and handover callbacks.
vi.mock("react-native", async () => await import("react-native-web"));
vi.mock("react-native-svg", () => ({ default: () => null, Path: () => null }));

type EditorProps = {
  onSave?: (stack: Tier) => Promise<unknown>;
  onSaveAs?: (name: string, stack: Tier) => Promise<unknown>;
};

const deferred = <T>() => {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
};

const primaryStack: Tier = {
  accountId: null,
  backups: [{ accountId: null, effort: "default", harness: "codex", model: "gpt-5" }],
  effort: "high",
  harness: "claude",
  model: "claude-opus-5-5",
};

const editedStack: Tier = {
  accountId: null,
  backups: [],
  effort: "medium",
  harness: "claude",
  model: "claude-sonnet-5-5",
};

const heavyPreset = {
  backups: primaryStack.backups,
  name: "Heavy",
  runner: {
    accountId: primaryStack.accountId,
    effort: primaryStack.effort,
    harness: primaryStack.harness,
    model: primaryStack.model,
  },
};

const renderCard = ({
  captureSelection,
  isAdding = false,
  onCancelAdd = vi.fn(),
  onOverwritePreset,
  onPreset = vi.fn(),
  onSavePreset,
}: {
  captureSelection?: () => () => boolean;
  isAdding?: boolean;
  onCancelAdd?: () => void;
  onOverwritePreset?: (name: string, stack: Tier) => Promise<unknown>;
  onPreset?: PresetChoice["onPreset"];
  onSavePreset?: (name: string, stack: Tier) => Promise<unknown>;
}) => {
  const presetChoice: PresetChoice = {
    backups: primaryStack.backups,
    onPreset,
    presets: [heavyPreset],
    ...(onOverwritePreset === undefined ? {} : { onOverwritePreset }),
    ...(onSavePreset === undefined ? {} : { onSavePreset }),
  };
  const element = ThreadPresetCard({
    ...(captureSelection === undefined ? {} : { captureSelection }),
    chosen: isAdding ? undefined : heavyPreset,
    drafts: {},
    harnesses: null,
    isAdding,
    onCancelAdd,
    onDelete: async () => {},
    onDraft: () => {},
    onRename: async () => {},
    presetChoice,
    stack: primaryStack,
  }) as ReactElement<EditorProps>;
  return { element, onCancelAdd, onPreset };
};

describe("ThreadPresetCard save handover", () => {
  it("applies the overwritten companion to the thread when it is still selected", async () => {
    const onOverwritePreset = vi.fn(async () => {});
    const { element, onPreset } = renderCard({
      captureSelection: () => () => true,
      onOverwritePreset,
    });

    await element.props.onSave?.(editedStack);

    expect(onOverwritePreset).toHaveBeenCalledWith("Heavy", editedStack);
    expect(onPreset).toHaveBeenCalledWith({ backups: editedStack.backups, name: "Heavy", runner: editedStack });
  });

  it("applies a newly saved companion to the thread and leaves add mode when it is still selected", async () => {
    const onSavePreset = vi.fn(async () => {});
    const { element, onCancelAdd, onPreset } = renderCard({
      captureSelection: () => () => true,
      isAdding: true,
      onSavePreset,
    });

    await element.props.onSaveAs?.("Fast", editedStack);

    expect(onSavePreset).toHaveBeenCalledWith("Fast", editedStack);
    expect(onCancelAdd).toHaveBeenCalledTimes(1);
    expect(onPreset).toHaveBeenCalledWith({ backups: editedStack.backups, name: "Fast", runner: editedStack });
  });

  it("skips applying the thread stack when another companion was selected during Overwrite", async () => {
    const pending = deferred<void>();
    let isCurrent = true;
    const onOverwritePreset = vi.fn(() => pending.promise);
    const { element, onPreset } = renderCard({
      captureSelection: () => () => isCurrent,
      onOverwritePreset,
    });

    const savePromise = element.props.onSave?.(editedStack);
    isCurrent = false;
    pending.resolve();
    await savePromise;

    expect(onOverwritePreset).toHaveBeenCalledWith("Heavy", editedStack);
    expect(onPreset).not.toHaveBeenCalled();
  });

  it("skips applying the thread stack when another companion was selected during Save as new", async () => {
    const pending = deferred<void>();
    let isCurrent = true;
    const onSavePreset = vi.fn(() => pending.promise);
    const { element, onCancelAdd, onPreset } = renderCard({
      captureSelection: () => () => isCurrent,
      isAdding: true,
      onSavePreset,
    });

    const savePromise = element.props.onSaveAs?.("Fast", editedStack);
    isCurrent = false;
    pending.resolve();
    await savePromise;

    expect(onSavePreset).toHaveBeenCalledWith("Fast", editedStack);
    expect(onCancelAdd).not.toHaveBeenCalled();
    expect(onPreset).not.toHaveBeenCalled();
  });
});
