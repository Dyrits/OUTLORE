import { describe, expect, it } from "vitest";
import { createKeyedOwnerActions } from "../../src/foundation/keyedOwnerActions";
import type { OwnerActionState } from "../../src/foundation/ownerAction";

describe("an owner action for each key", () => {
  it("keeps a key's write going, and says its refusal, while another key is asked for", async () => {
    const states = new Map<string, OwnerActionState>();
    const actionOf = createKeyedOwnerActions((key, state) => states.set(key, state));
    let refuse: (reason: Error) => void = () => {};
    const first = actionOf("a").run(
      () =>
        new Promise<void>((_, reject) => {
          refuse = reject;
        }),
    );
    expect(actionOf("b").state()).toEqual({ error: null, isPending: false });
    expect(await actionOf("a").run(async () => "again")).toEqual({ _tag: "Ignored" });
    refuse(new Error("Not now."));
    await first;
    expect(states.get("a")).toEqual({ error: "Not now.", isPending: false });
    expect(states.has("b")).toBe(false);
  });
});
