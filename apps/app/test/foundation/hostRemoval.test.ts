import { describe, expect, it } from "vitest";
import { removeAndReselect } from "../../src/foundation/hostRemoval";

/** A removal that the test completes by hand, and the selection it may move. */
const removalOfHostA = () => {
  let selected: string | null = "host-a";
  const published: Array<ReadonlyArray<string>> = [];
  let complete: () => void = () => {};
  const hasMoved = removeAndReselect({
    fallbackOf: (remaining: ReadonlyArray<string>) => remaining[0] ?? null,
    publish: (remaining) => published.push(remaining),
    readSelected: () => selected,
    remove: () =>
      new Promise<ReadonlyArray<string>>((resolve) => {
        complete = () => resolve(["host-b"]);
      }),
    removedId: "host-a",
    select: (next) => {
      selected = next;
    },
  });
  return {
    choose: (next: string | null) => {
      selected = next;
    },
    complete: () => complete(),
    hasMoved,
    published,
    readSelected: () => selected,
  };
};

describe("removing a paired host", () => {
  it("moves the selection to the fallback while the removed host is still selected", async () => {
    const removal = removalOfHostA();
    removal.complete();

    expect(await removal.hasMoved).toBe(true);
    expect(removal.readSelected()).toBe("host-b");
    expect(removal.published).toEqual([["host-b"]]);
  });

  it("keeps another host chosen while the removal was pending", async () => {
    const removal = removalOfHostA();
    removal.choose("host-c");
    removal.complete();

    expect(await removal.hasMoved).toBe(false);
    expect(removal.readSelected()).toBe("host-c");
  });

  it("keeps this computer chosen while the removal was pending", async () => {
    const removal = removalOfHostA();
    removal.choose(null);
    removal.complete();

    expect(await removal.hasMoved).toBe(false);
    expect(removal.readSelected()).toBeNull();
  });
});
