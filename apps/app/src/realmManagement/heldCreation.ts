import { crestIndex } from "../crest";
import { messageOf } from "../foundation/client";
import { initialRealmCreationDraftOf, type RealmCreationDraft } from "./realmCreationRules";

/** What the Create Realm dialog keeps between mounts, so a host switch that unmounts it loses nothing. */
export type HeldCreation = {
  readonly draft: RealmCreationDraft;
  /** The host chosen, as the device's Realm cards key it, or null for the host the window shows. */
  readonly hostKey: string | null;
};

const freshCreationOf = (): HeldCreation => ({ draft: initialRealmCreationDraftOf(crestIndex), hostKey: null });

// Held outside the tree, as the Workshop's preset session is: a host switch unmounts the dialog and remounts it.
let held = freshCreationOf();

/** The creation the dialog starts from when it mounts. */
export const readHeldCreation = (): HeldCreation => held;

/** Keeps what the owner has chosen so far. */
export const holdCreation = (next: HeldCreation): void => {
  held = next;
};

/** Where the sending of the creation stands, whichever mount of the dialog started it. */
export type CreationAttempt = {
  /** Why the last send was refused, or null. */
  readonly failure: string | null;
  readonly isSending: boolean;
};

const idleAttempt: CreationAttempt = { failure: null, isSending: false };

let attempt = idleAttempt;
const listeners = new Set<() => void>();

const keepAttempt = (next: CreationAttempt) => {
  attempt = next;
  for (const listener of listeners) listener();
};

/** The sending as it stands now. */
export const readCreationAttempt = (): CreationAttempt => attempt;

/** Calls the listener when the sending changes, and returns how to stop. */
export const subscribeCreationAttempt = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

/** Sends the creation unless one is already on its way, and keeps how it ended. */
export const sendCreation = async (send: () => Promise<void>): Promise<void> => {
  if (attempt.isSending) return;
  keepAttempt({ failure: null, isSending: true });
  try {
    await send();
    keepAttempt(idleAttempt);
  } catch (reason) {
    keepAttempt({ failure: messageOf(reason), isSending: false });
  }
};

/** Forgets why the last send was refused, once the owner changes what they asked for. */
export const clearCreationFailure = (): void => {
  if (attempt.failure !== null) keepAttempt({ ...attempt, failure: null });
};

/** Leaves a fresh draft for the next time the dialog opens, as closing it does; a send still on its way stays one. */
export const resetHeldCreation = (): void => {
  held = freshCreationOf();
  clearCreationFailure();
};
