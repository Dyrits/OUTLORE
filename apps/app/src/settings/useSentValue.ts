import { useEffect, useRef, useState } from "react";
import { messageOf } from "../foundation/client";

type Sent<Value> = { readonly value: Value };

/**
 * Saves a value sent to the host whole, and shows and edits from the latest sent until the host's answer reaches the screen:
 * two edits made before then would otherwise both start from the same stale value, and the second would undo the first.
 */
export function useSentValue<Value>(hostValue: Value, send: (value: Value) => Promise<unknown>) {
  const [error, setError] = useState<string | null>(null);
  const [shown, setShown] = useState<Sent<Value> | null>(null);
  // Read when an edit is made, which can be before the render that follows the last one.
  const latest = useRef<Sent<Value> | null>(null);
  const inFlight = useRef(0);
  const hold = (next: Sent<Value> | null) => {
    latest.current = next;
    setShown(next);
  };
  // biome-ignore lint/correctness/useExhaustiveDependencies: the host's value reaching the screen is what ends the hold.
  useEffect(() => {
    if (inFlight.current === 0) hold(null);
  }, [hostValue]);
  const save = (value: Value) => {
    const sent = { value };
    setError(null);
    hold(sent);
    inFlight.current += 1;
    send(value)
      .catch((reason) => {
        // A refused earlier save leaves the later one held: it carries the whole value and is still on its way.
        if (latest.current === sent) hold(null);
        setError(messageOf(reason));
      })
      .finally(() => {
        inFlight.current -= 1;
      });
  };
  return {
    error,
    latest: () => (latest.current === null ? hostValue : latest.current.value),
    save,
    value: shown === null ? hostValue : shown.value,
  };
}
