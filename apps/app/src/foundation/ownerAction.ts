// The write seam for owner-triggered actions: pending state, double-submit protection, error formatting, stale-answer
// suppression, and disposal on unmount. Plain TypeScript with no React dependency, so every transition is tested in Node.

import { messageOf } from "./client";

/** How overlapping calls to `run` behave: `"single"` drops a second call while one runs; `"latest"` supersedes older answers. */
export type OwnerActionConcurrency = "latest" | "single";

/** The observable state of an owner action. */
export type OwnerActionState = {
  readonly error: string | null;
  readonly isPending: boolean;
};

/** The settled outcome of one `run` call; never rejects with an unhandled error. */
export type OwnerActionOutcome<Value> =
  | { readonly _tag: "Done"; readonly value: Value }
  | { readonly _tag: "Failed"; readonly error: string }
  | { readonly _tag: "Ignored" };

/** Options configuring an owner action controller. */
export type OwnerActionOptions = {
  readonly concurrency?: OwnerActionConcurrency;
};

/** Controls pending state, error formatting, concurrency, and disposal for an owner-triggered write action. */
export interface OwnerAction {
  /** Clears the current error without affecting an in-flight action. */
  readonly clearError: () => void;
  /** Stops further state notifications and suppresses answers from any in-flight work. */
  readonly dispose: () => void;
  /** Runs an asynchronous write action according to the configured concurrency rule. */
  readonly run: <Value>(work: () => Promise<Value>) => Promise<OwnerActionOutcome<Value>>;
  /** Sets or clears the displayed error message while the controller is active. */
  readonly setError: (message: string | null) => void;
  /** Reads the current state synchronously, even before a component re-renders. */
  readonly state: () => OwnerActionState;
}

const ignored: OwnerActionOutcome<never> = { _tag: "Ignored" };

/** Creates a stateful controller for owner-triggered writes with pending, error, stale-answer, and disposal guards. */
export function createOwnerAction(
  onChange: (next: OwnerActionState) => void,
  options: OwnerActionOptions = {},
): OwnerAction {
  const concurrency = options.concurrency ?? "single";
  let isActive = true;
  let generation = 0;
  let inFlight = 0;
  let current: OwnerActionState = { error: null, isPending: false };

  const publish = (next: OwnerActionState) => {
    if (!isActive) return;
    if (current.error === next.error && current.isPending === next.isPending) return;
    current = next;
    onChange(next);
  };

  const setError = (message: string | null) => publish({ error: message, isPending: current.isPending });

  const run = <Value>(work: () => Promise<Value>): Promise<OwnerActionOutcome<Value>> => {
    if (!isActive) return Promise.resolve(ignored);
    if (concurrency === "single" && inFlight > 0) return Promise.resolve(ignored);
    const started = ++generation;
    inFlight += 1;
    publish({ error: null, isPending: true });
    let pending: Promise<Value>;
    try {
      pending = work();
    } catch (reason) {
      pending = Promise.reject(reason);
    }
    return pending.then(
      (value): OwnerActionOutcome<Value> => {
        inFlight -= 1;
        if (!isActive) return ignored;
        if (started !== generation) {
          if (inFlight === 0) publish({ error: current.error, isPending: false });
          return ignored;
        }
        publish({ error: null, isPending: inFlight > 0 });
        return { _tag: "Done", value };
      },
      (reason: unknown): OwnerActionOutcome<Value> => {
        inFlight -= 1;
        if (!isActive) return ignored;
        if (started !== generation) {
          if (inFlight === 0) publish({ error: current.error, isPending: false });
          return ignored;
        }
        const message = messageOf(reason);
        publish({ error: message, isPending: inFlight > 0 });
        return { _tag: "Failed", error: message };
      },
    );
  };

  const dispose = () => {
    isActive = false;
    generation += 1;
  };

  return {
    clearError: () => setError(null),
    dispose,
    run,
    setError,
    state: () => current,
  };
}
