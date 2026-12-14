import { useCallback, useEffect, useRef, useState } from "react";
import { createOwnerAction, type OwnerAction, type OwnerActionOptions, type OwnerActionState } from "./ownerAction";

const idleState: OwnerActionState = { error: null, isPending: false };

/** React hook binding an `OwnerAction` controller to component state, disposing in-flight answers on unmount. */
export function useOwnerAction(options?: OwnerActionOptions): OwnerActionState & Omit<OwnerAction, "dispose"> {
  const concurrency = options?.concurrency;
  const [state, setState] = useState<OwnerActionState>(idleState);
  const actionRef = useRef<OwnerAction | null>(null);
  const wasDisposedRef = useRef(false);
  if (actionRef.current === null) {
    actionRef.current = createOwnerAction(setState, concurrency === undefined ? {} : { concurrency });
  }
  useEffect(() => {
    if (wasDisposedRef.current) {
      actionRef.current = createOwnerAction(setState, concurrency === undefined ? {} : { concurrency });
      wasDisposedRef.current = false;
      setState(idleState);
    }
    const action = actionRef.current;
    return () => {
      // Keep the disposed controller in actionRef so post-unmount calls return Ignored instead of resurrecting one.
      action?.dispose();
      wasDisposedRef.current = true;
    };
  }, [concurrency]);
  const run = useCallback(<Value>(work: () => Promise<Value>) => {
    const action = actionRef.current;
    if (action === null) return Promise.resolve({ _tag: "Ignored" } as const);
    return action.run(work);
  }, []);
  const clearError = useCallback(() => actionRef.current?.clearError(), []);
  const setError = useCallback((message: string | null) => actionRef.current?.setError(message), []);
  const readState = useCallback(() => actionRef.current?.state() ?? idleState, []);
  return {
    clearError,
    error: state.error,
    isPending: state.isPending,
    run,
    setError,
    state: readState,
  };
}
