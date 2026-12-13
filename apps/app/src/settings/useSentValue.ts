import { useEffect, useRef, useState } from "react";
import { useOwnerAction } from "../foundation/useOwnerAction";

type Sent<Value> = { readonly value: Value };

/**
 * Saves a value sent to the host whole, and shows and edits from the latest sent until the host's answer reaches the screen:
 * two edits made before then would otherwise both start from the same stale value, and the second would undo the first.
 */
export function useSentValue<Value>(hostValue: Value, send: (value: Value) => Promise<unknown>) {
  const action = useOwnerAction({ concurrency: "latest" });
  const [shown, setShown] = useState<Sent<Value> | null>(null);
  // Read when an edit is made, which can be before the render that follows the last one.
  const latest = useRef<Sent<Value> | null>(null);
  const hold = (next: Sent<Value> | null) => {
    latest.current = next;
    setShown(next);
  };
  // biome-ignore lint/correctness/useExhaustiveDependencies: the host's value reaching the screen is what ends the hold.
  useEffect(() => {
    if (!action.state().isPending) hold(null);
  }, [hostValue]);
  const save = (value: Value) => {
    const sent = { value };
    hold(sent);
    void action
      .run(() => send(value))
      .then((outcome) => {
        // A refused earlier save is ignored by the latest-wins action, leaving the newer value held.
        if (outcome._tag === "Failed" && latest.current === sent) hold(null);
      });
  };
  return {
    error: action.error,
    latest: () => (latest.current === null ? hostValue : latest.current.value),
    save,
    value: shown === null ? hostValue : shown.value,
  };
}
