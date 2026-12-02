import { initialRealmCreationDraftOf, type RealmCreationDraft } from "./realmCreationRules";

/** What the Create Realm dialog keeps between mounts, so a host switch that unmounts it loses nothing. */
export type HeldCreation = {
  readonly draft: RealmCreationDraft;
  /** The host chosen, as the device's Realm cards key it, or null for the host the window shows. */
  readonly hostKey: string | null;
};

const freshCreationOf = (): HeldCreation => ({ draft: initialRealmCreationDraftOf(), hostKey: null });

// Held outside the tree, as the Workshop's preset session is: a host switch unmounts the dialog and remounts it.
let held = freshCreationOf();

/** The creation the dialog starts from when it mounts. */
export const readHeldCreation = (): HeldCreation => held;

/** Keeps what the owner has chosen so far. */
export const holdCreation = (next: HeldCreation): void => {
  held = next;
};

/** Leaves a fresh draft for the next time the dialog opens, as closing it does. */
export const resetHeldCreation = (): void => {
  held = freshCreationOf();
};
