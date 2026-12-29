import { createOwnerAction, type OwnerAction, type OwnerActionState } from "./ownerAction";

/**
 * One owner action for each key, made when first asked for and kept as long as the holder. A panel showing a key can
 * leave while its write is on the way, and finds it still pending, or refused, when it comes back.
 */
export function createKeyedOwnerActions(onChange: (key: string, state: OwnerActionState) => void) {
  const actions = new Map<string, OwnerAction>();
  return (key: string): OwnerAction => {
    const held = actions.get(key);
    if (held !== undefined) return held;
    const made = createOwnerAction((state) => onChange(key, state));
    actions.set(key, made);
    return made;
  };
}
