import type { CompanionPresetEdit, Request, Tier } from "@outlore/contracts";
import { type KeptDrafts, keptRenamed, keptWith, keptWithout, liveDraftsOf, ownValue } from "./presetDrafts";

/** Sends one edit of the Companion preset library, the only request that changes it. */
export type SendPresetEdit = (edit: CompanionPresetEdit) => Promise<unknown>;

/** The one place a `ChangeCompanionPreset` request is built, for whichever service client a surface holds. */
export const sendPresetEdit =
  (client: { request: (request: Request) => Promise<unknown> }): SendPresetEdit =>
  (edit) =>
    client.request({ _tag: "ChangeCompanionPreset", edit });

/** What a surface calls its presets: how a preset added or renamed is keyed, and the key a session starts on. */
export type PresetKeys<Key extends string> = {
  added: (name: string) => Key;
  home: Key;
  renamed: (key: Key, nextName: string) => Key;
};

/** What the session draws from; each change is a new object, so a store hook can compare snapshots. */
export type PresetSessionState<Key extends string> = {
  /** The chain of the preset being made, when the surface previews it (the Workshop); null while it is edited in the editor alone. */
  readonly addDraft: Tier | null;
  readonly isAdding: boolean;
  /** Each preset's unsaved chain, kept while another is shown. */
  readonly kept: KeptDrafts;
  /** Saves in flight by key, so an editor stays locked while it is drawn again or its preset is renamed. */
  readonly saving: Readonly<Record<string, number>>;
  /** What the surface chose; a surface that follows its host (a thread) reads the host's own answer instead. */
  readonly selected: Key;
};

/** What the surface plugs in, read when a call starts: how to send, and what a saved preset puts in place. */
export type PresetHost = {
  /** Runs once a save of a preset settles while it is still what the surface shows, such as a thread taking the saved stack. */
  applied: ((preset: { name: string; stack: Tier }) => void) | null;
  send: SendPresetEdit;
};

const unbound: PresetHost = {
  applied: null,
  send: () => Promise.reject(new Error("No way to edit presets is bound.")),
};

/** The lock key used while a new preset draft (not yet saved under a name) is being saved. */
export const addLockKey = "__add__";

/**
 * One editing session of the Companion presets: what is selected, each preset's kept draft, the draft of a preset being added, the saves in flight, and the four edits sent.
 * An answer from the service is applied only if what the surface showed when the call began is still shown, so a late answer never moves the owner or hands over a stack they have left.
 * The Workshop holds one for the page and a thread's Companions tab one per tab; components only draw its state.
 */
export function createPresetSession<Key extends string>(keys: PresetKeys<Key>) {
  let state: PresetSessionState<Key> = { addDraft: null, isAdding: false, kept: {}, saving: {}, selected: keys.home };
  let host = unbound;
  let followed: Key | null = null;
  let version = 0;
  let isAttached = true;
  const listeners = new Set<() => void>();
  const saves = new Set<{ isAdd: boolean; key: string }>();

  const publish = (change: Partial<PresetSessionState<Key>>) => {
    state = { ...state, ...change };
    for (const listener of listeners) listener();
  };
  const publishSaving = () => {
    const saving: Record<string, number> = {};
    for (const save of saves) saving[save.key] = (ownValue(saving, save.key) ?? 0) + 1;
    publish({ saving });
  };
  const isSaving = (key: string) => (ownValue(state.saving, key) ?? 0) > 0;
  const selectedNow = () => followed ?? state.selected;
  /** What a call in flight saw shown when it began; a rename of the preset it saw moves it to the new key. */
  const pending = new Set<{ isAdding: boolean; selected: Key; version: number }>();
  const holds = (at: { isAdding: boolean; selected: Key; version: number }) =>
    isAttached && version === at.version && state.isAdding === at.isAdding && selectedNow() === at.selected;
  /** Runs a call that began with what is shown now; the check it is given tells whether that still is, when the call settles. */
  const watch = async <Result>(run: (isStillShown: () => boolean) => Promise<Result>): Promise<Result> => {
    const at = { isAdding: state.isAdding, selected: selectedNow(), version };
    pending.add(at);
    try {
      return await run(() => holds(at));
    } finally {
      pending.delete(at);
    }
  };
  /** Runs a save under a lock on `key`; the save can ask which key it holds by then, as a rename moves it. */
  const lock = async <Result>(
    key: string | null,
    action: (heldKey: () => string | null) => Promise<Result>,
    isAdd = false,
  ): Promise<Result> => {
    if (key === null) return action(() => null);
    const save = { isAdd, key };
    saves.add(save);
    publishSaving();
    try {
      return await action(() => save.key);
    } finally {
      saves.delete(save);
      publishSaving();
    }
  };
  const select = (key: Key) => {
    version += 1;
    followed = null;
    publish({ addDraft: null, isAdding: false, selected: key });
  };

  return {
    /** Whether a call that ends now still applies: a thread unmounted its tab for good. */
    attach: () => {
      isAttached = true;
      return () => {
        isAttached = false;
      };
    },
    bind: (next: PresetHost) => {
      host = next;
    },
    cancelAdd: () => {
      version += 1;
      publish({ addDraft: null, isAdding: false });
    },
    /** Drops the preset being made and every kept chain, as when the tab closes. */
    discardDrafts: () => {
      version += 1;
      publish({ addDraft: null, isAdding: false, kept: {} });
    },
    /** The chain of the preset being made, as it is edited. */
    editAdd: (draft: Tier) => {
      if (state.isAdding) publish({ addDraft: draft });
    },
    /** Tells the session what the host shows now, such as the preset a thread's stack matches; ignored while a preset is being made. */
    follow: (key: Key) => {
      if (!state.isAdding) followed = key;
    },
    get: () => state,
    isSaving,
    keep: (key: string, saved: Tier, next: Tier | null) => publish({ kept: keptWith(state.kept, key, saved, next) }),
    liveDrafts: (savedOf: (key: string) => Tier | null) => liveDraftsOf(state.kept, savedOf),
    /** Replaces a saved preset's whole stack; once saved and still shown, it is handed over. */
    overwrite: async (key: Key, name: string, stack: Tier) => {
      if (isSaving(key)) return;
      const { applied, send } = host;
      await watch(async (isStillShown) => {
        await lock(key, () => send({ _tag: "SetStack", name, stack }));
        if (isStillShown()) applied?.({ name, stack });
      });
    },
    /** Deletes a saved preset: what was kept for it goes too, so a later preset of the same name starts clean. */
    remove: async (key: Key, name: string) => {
      await host.send({ _tag: "Delete", name });
      publish({ kept: keptWithout(state.kept, key) });
    },
    /** Renames a saved preset: what was kept and locked for it follows, and so does the surface when it still shows it. */
    rename: async (key: Key, name: string, nextName: string) => {
      await watch(async (isStillShown) => {
        await host.send({ _tag: "Rename", name, nextName });
        const nextKey = keys.renamed(key, nextName);
        if (nextKey === key) return;
        for (const save of saves) if (!save.isAdd && save.key === key) save.key = nextKey;
        publish({ kept: keptRenamed(state.kept, key, nextKey) });
        publishSaving();
        if (!isStillShown()) return;
        // A call in flight on this preset, such as an overwrite, still sees it shown under its new name.
        const carried = [...pending].filter((at) => holds(at) && at.selected === key);
        select(nextKey);
        for (const at of carried) Object.assign(at, { selected: nextKey, version });
      });
    },
    /** Leaves the session as new: nothing kept, back on the key it started on; saves in flight stay. */
    reset: () => {
      select(keys.home);
      publish({ kept: {} });
    },

    /**
     * Saves a new preset. When `sourceKey` is given, it locks and drops that source preset's kept draft (following any
     * rename in flight); when omitted (a preset made from no saved one), it locks under `unsavedKey` without clearing
     * any preset draft. Once saved and still wanted, the surface shows it and it is handed over.
     */
    saveAs: async (name: string, stack: Tier, sourceKey: string | null = null, unsavedKey: string = addLockKey) => {
      const isAdd = sourceKey === null;
      const lockKey = sourceKey ?? unsavedKey;
      if (isSaving(lockKey)) return;
      const { applied, send } = host;
      await watch(async (isStillShown) => {
        await lock(
          lockKey,
          async (heldKey) => {
            await send({ _tag: "Add", name, stack });
            // The draft became the new preset, so the source goes back to its saved chain, under the name it has by now.
            if (!isAdd) {
              const source = heldKey();
              if (source !== null) publish({ kept: keptWithout(state.kept, source) });
            }
          },
          isAdd,
        );
        if (!isStillShown()) return;
        select(keys.added(name));
        applied?.({ name, stack });
      });
    },
    select,
    /** Starts a preset being made; `seed` is its chain when the surface previews it. */
    startAdd: (seed: Tier | null = null) => {
      version += 1;
      publish({ addDraft: seed, isAdding: true });
    },
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    /** Keeps `key` locked as saving while `action` runs, for a save that is not one of the four edits. */
    track: lock,
  };
}

export type PresetSession<Key extends string> = ReturnType<typeof createPresetSession<Key>>;

/** A thread's Companions tab keys a preset by its own name and starts on the stack the thread has. */
export const threadPresetKeys: PresetKeys<string> = {
  added: (name) => name,
  home: "current",
  renamed: (_key, nextName) => nextName,
};
