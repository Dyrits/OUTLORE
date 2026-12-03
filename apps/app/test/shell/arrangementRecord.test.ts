import { afterEach, describe, expect, it } from "vitest";
import { leafOf, loadArrangement, markArrangementOpened, saveArrangement } from "../../src/shell/arrangement";
import { openPane } from "../../src/shell/arrangement/arrangement";
import {
  type ArrangementStorage,
  arrangementStorageKey,
  createMemoryArrangementStorage,
} from "../../src/shell/arrangement/arrangementStore";

const twoPanes = openPane(leafOf("quest"), "quest", "errand");
const panes = { arrangement: twoPanes, folded: [], recency: ["quest", "errand"] };
const lonePane = { arrangement: leafOf("other"), folded: [], recency: ["other"] };
const original = Object.getOwnPropertyDescriptor(globalThis, "localStorage");

afterEach(() => {
  if (original === undefined) Reflect.deleteProperty(globalThis, "localStorage");
  else Object.defineProperty(globalThis, "localStorage", original);
});

// A stand-in store whose first read fails, as a locked or briefly refusing device store does.
const fakeStorageFailingFirstRead = (inner: ArrangementStorage): ArrangementStorage => {
  let reads = 0;
  return {
    ...inner,
    getItem: (key) => {
      reads += 1;
      if (reads === 1) throw new Error("The store refused the read");
      return inner.getItem(key);
    },
  };
};

describe("writing arrangements over a store that cannot be fully read", () => {
  it("writes nothing when the device store refuses the read", () => {
    const writes: string[] = [];
    Object.defineProperty(globalThis, "localStorage", {
      configurable: true,
      value: {
        getItem: () => {
          throw new Error("The store refused the read");
        },
        setItem: (_key: string, value: string) => {
          writes.push(value);
        },
      },
    });

    saveArrangement("host", "quest", panes);

    expect(writes).toEqual([]);
    expect(loadArrangement("host", "quest")).toBeNull();
  });

  it("keeps a saved layout when the read that records an opening fails", () => {
    const storage = createMemoryArrangementStorage();
    saveArrangement("host", "quest", panes, storage, 100);

    markArrangementOpened("host", "quest", lonePane, fakeStorageFailingFirstRead(storage), 200);

    expect(loadArrangement("host", "quest", null, storage)?.arrangement).toEqual(twoPanes);
  });

  it("keeps other hosts' layouts when one host's entry is not a set of records", () => {
    const storage = createMemoryArrangementStorage();
    const kept = { arrangement: twoPanes, recency: [], updatedAt: 10 };
    storage.setItem(arrangementStorageKey, JSON.stringify({ hosts: { bad: 5, good: { quest: kept } }, version: 1 }));

    saveArrangement("new", "quest", lonePane, storage, 100);

    expect(loadArrangement("good", "quest", null, storage)?.arrangement).toEqual(twoPanes);
  });
});

describe("reading a stored tree nested without bound", () => {
  it("skips that record and still reads and writes the others", () => {
    const storage = createMemoryArrangementStorage();
    const levels = 100_000;
    // Written as text: building or serialising a tree this deep would itself exhaust the stack.
    const opening = '{"_tag":"Split","axis":"horizontal","weights":[1],"children":['.repeat(levels);
    const deep = `${opening}${JSON.stringify(leafOf("deep"))}${"]}".repeat(levels)}`;
    const good = JSON.stringify({ arrangement: twoPanes, recency: [], updatedAt: 10 });
    storage.setItem(
      arrangementStorageKey,
      `{"hosts":{"host":{"deep":{"arrangement":${deep},"recency":[]},"quest":${good}}},"version":1}`,
    );

    expect(loadArrangement("host", "deep", null, storage)).toBeNull();
    expect(loadArrangement("host", "quest", null, storage)?.arrangement).toEqual(twoPanes);
    saveArrangement("host", "other", lonePane, storage, 100);
    expect(loadArrangement("host", "quest", null, storage)?.arrangement).toEqual(twoPanes);
  });
});
