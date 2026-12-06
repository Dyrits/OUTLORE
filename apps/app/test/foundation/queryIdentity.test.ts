import type { MissionId, Request, ThreadId } from "@outlore/contracts";
import type { OpenTransport, TransportHandlers } from "@outlore/controller";
import { describe, expect, it, vi } from "vitest";
import { ServiceClient } from "../../src/foundation/client";
import { allMissions, archivedMissions, listedMissions } from "../../src/foundation/queries";
import { requestKeyOf } from "../../src/foundation/requestSharing";
import { useServiceQuery } from "../../src/foundation/useServiceQuery";

type Shown = { data: unknown; error: string | null };

type HookSlot = {
  cleanup: (() => void) | undefined;
  deps: ReadonlyArray<unknown> | undefined;
  /** Called when the state changes outside a render, as a renderer would draw the hook again. */
  onUpdate: (() => void) | undefined;
  state: unknown;
};

// Minimal single-hook renderer so a test can mount several independent screens and re-render one with a new request.
const { active } = vi.hoisted(() => ({ active: { current: null as HookSlot | null } }));

const sameDeps = (left: ReadonlyArray<unknown> | undefined, right: ReadonlyArray<unknown> | undefined) =>
  left !== undefined &&
  right !== undefined &&
  left.length === right.length &&
  left.every((item, index) => Object.is(item, right[index]));

vi.mock("react", () => ({
  useEffect: (start: () => (() => void) | undefined, deps?: ReadonlyArray<unknown>) => {
    const slot = active.current;
    if (slot === null) {
      start();
      return;
    }
    if (sameDeps(slot.deps, deps)) return;
    slot.cleanup?.();
    slot.deps = deps;
    slot.cleanup = start();
  },
  useState: (initial: unknown) => {
    const slot = active.current;
    if (slot === null) {
      let value = typeof initial === "function" ? initial() : initial;
      return [
        value,
        (update: unknown) => {
          value = typeof update === "function" ? update(value) : update;
        },
      ];
    }
    if (slot.state === undefined) slot.state = typeof initial === "function" ? initial() : initial;
    return [
      slot.state,
      (update: unknown) => {
        const before = slot.state;
        slot.state = typeof update === "function" ? update(slot.state) : update;
        if (active.current !== slot && !Object.is(before, slot.state)) slot.onUpdate?.();
      },
    ];
  },
}));

const connected = async () => {
  const sent = vi.fn();
  let receive: TransportHandlers["onText"] = () => {};
  const open: OpenTransport = (handlers) => {
    receive = handlers.onText;
    queueMicrotask(handlers.onOpen);
    return { close: () => {}, isOpen: true, send: sent };
  };
  const client = await ServiceClient.connectThrough(open, "fixture-host");
  const requestsSent = () =>
    sent.mock.calls.map(([text]) => JSON.parse(String(text)) as { id: string; request: unknown });
  const answer = async (id: string, value: unknown) => {
    receive(JSON.stringify({ _tag: "Success", id, value }));
    await new Promise((resolve) => setTimeout(resolve, 0));
  };
  return { answer, client, receive: (text: string) => receive(text), requestsSent, sent };
};

/** Rebuilds an object (and any nested plain objects) with reversed key insertion order. */
const reversedKeysOf = <T extends Record<string, unknown>>(value: T): T =>
  Object.fromEntries(
    Object.entries(value)
      .reverse()
      .map(([name, entry]) => [
        name,
        typeof entry === "object" && entry !== null && !Array.isArray(entry)
          ? reversedKeysOf(entry as Record<string, unknown>)
          : entry,
      ]),
  ) as T;

/** Mounts a hook with its own state and effect slot, allowing re-renders with updated inputs. */
const mountHook = <Input, Result>(render: (input: Input) => Result, initial: NoInfer<Input>) => {
  const slot: HookSlot = { cleanup: void 0, deps: void 0, onUpdate: void 0, state: void 0 };
  let latest: Result;
  let latestInput = initial;
  // Like a renderer, renders again while the state changes, so `latest` is what the hook settles on.
  const run = (input: Input) => {
    latestInput = input;
    for (let pass = 0; pass < 5; pass++) {
      const before = slot.state;
      active.current = slot;
      try {
        latest = render(input);
      } finally {
        active.current = null;
      }
      if (Object.is(slot.state, before)) break;
    }
    return latest;
  };
  slot.onUpdate = () => {
    run(latestInput);
  };
  run(initial);
  return {
    query: () => latest,
    rerender: run,
    shown: () => slot.state as Shown,
    unmount: () => {
      slot.cleanup?.();
      slot.cleanup = void 0;
    },
  };
};

const mountScreen = <Result>(render: () => Result) => mountHook(() => render(), null);

const skill = (name: string) => [{ description: name, name, path: `/${name}/SKILL.md` }];

describe("request identity", () => {
  it("derives one canonical identity from a request regardless of field order", () => {
    const first = { _tag: "ReadMission", missionId: "m" as MissionId, threadId: null } as const;
    const reordered = reversedKeysOf(first) as Request;
    expect(JSON.stringify(first)).not.toBe(JSON.stringify(reordered));
    expect(requestKeyOf(first)).toBe(requestKeyOf(reordered));
    expect(requestKeyOf(first)).not.toBe(
      requestKeyOf({ _tag: "ReadMission", missionId: "m" as MissionId, threadId: "t" as ThreadId }),
    );
    expect(requestKeyOf({ _tag: "ReadChronicle" })).not.toBe(requestKeyOf({ _tag: "ReadSettings" }));
    expect(requestKeyOf(allMissions)).not.toBe(requestKeyOf(listedMissions));
    expect(requestKeyOf(allMissions)).not.toBe(requestKeyOf(archivedMissions));
  });

  it("canonicalizes nested request objects regardless of field order", () => {
    const first = {
      _tag: "ReadConnectorChoices",
      level: { _tag: "Quest", missionId: "m" as MissionId },
    } as const;
    const reordered = reversedKeysOf(first) as Request;
    expect(JSON.stringify(first)).not.toBe(JSON.stringify(reordered));
    expect(requestKeyOf(first)).toBe(requestKeyOf(reordered));
  });
});

describe("read cache identity", () => {
  it("shares one cache entry and subscription across screens asking the same request", async () => {
    const { answer, client, receive, requestsSent } = await connected();
    const request = { _tag: "ListSkills", workspacePath: "/repo" } as const;
    const first = mountScreen(() => useServiceQuery(client, request));
    const second = mountScreen(() => useServiceQuery(client, reversedKeysOf(request)));
    expect(requestsSent()).toHaveLength(1);
    await answer("1", skill("shared"));
    expect(first.shown().data).toEqual(skill("shared"));
    expect(second.shown().data).toBe(first.shown().data);

    // One subscription: a committed change triggers one read, not one per mounted screen.
    receive(JSON.stringify({ _tag: "Changed", sequence: 1, topics: ["work"] }));
    expect(requestsSent()).toHaveLength(2);
    await answer("2", skill("updated"));
    expect(first.shown().data).toEqual(skill("updated"));
    expect(second.shown().data).toBe(first.shown().data);

    // Refreshing through one screen updates the other because both hold the same entry.
    first.query().refresh();
    expect(requestsSent()).toHaveLength(3);
    await answer("3", skill("refreshed"));
    expect(second.shown().data).toEqual(skill("refreshed"));

    // A screen mounting later receives the cached answer at once without issuing another read.
    const later = mountScreen(() => useServiceQuery(client, request));
    expect(later.shown().data).toEqual(skill("refreshed"));
    expect(requestsSent()).toHaveLength(3);
    client.close();
  });

  it("keeps requests that differ in any field apart so entries can never collide", async () => {
    const { answer, client, requestsSent } = await connected();
    const one = mountScreen(() => useServiceQuery(client, { _tag: "ListSkills", workspacePath: "/a" }));
    const two = mountScreen(() => useServiceQuery(client, { _tag: "ListSkills", workspacePath: "/b" }));
    expect(requestsSent()).toHaveLength(2);
    await answer("1", skill("from-a"));
    await answer("2", skill("from-b"));
    expect(one.shown().data).toEqual(skill("from-a"));
    expect(two.shown().data).toEqual(skill("from-b"));
    client.close();
  });

  it("re-subscribes automatically when any request field changes and ignores equivalent re-renders", async () => {
    const { answer, client, requestsSent } = await connected();
    const screen = mountHook(
      (workspacePath: string | null) => useServiceQuery(client, { _tag: "ListSkills", workspacePath }),
      "/a",
    );
    expect(requestsSent()).toHaveLength(1);
    await answer("1", skill("from-a"));
    expect(screen.shown().data).toEqual(skill("from-a"));
    expect(screen.query().data).toEqual(skill("from-a"));

    // Re-rendering with a fresh object that encodes the same request keeps the same entry and sends nothing.
    screen.rerender("/a");
    expect(requestsSent()).toHaveLength(1);
    expect(screen.shown().data).toEqual(skill("from-a"));

    // Changing any request field changes the derived identity and fetches the new entry; stale keys are impossible.
    screen.rerender("/b");
    expect(requestsSent()).toHaveLength(2);
    expect(screen.query().data).toBeNull();
    await answer("2", skill("from-b"));
    expect(screen.shown().data).toEqual(skill("from-b"));
    client.close();
  });

  it("tells the kind of the service's refusal apart from its words, and clears it when the read succeeds", async () => {
    const { answer, client, receive, requestsSent } = await connected();
    const screen = mountScreen(() => useServiceQuery(client, { _tag: "ListSkills", workspacePath: "/a" }));
    receive(JSON.stringify({ _tag: "Failure", error: { kind: "NotFound", message: "Gone, in any words." }, id: "1" }));
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(screen.query().error).toBe("Gone, in any words.");
    expect(screen.query().errorKind).toBe("NotFound");
    // The next read succeeds: the failure and its kind are gone.
    screen.query().refresh();
    expect(requestsSent()).toHaveLength(2);
    await answer("2", skill("back"));
    expect(screen.query().error).toBeNull();
    expect(screen.query().errorKind).toBeNull();
    client.close();
  });

  it("shares one in-flight client request when equal queries arrive with fields in different order", async () => {
    const { answer, client, requestsSent } = await connected();
    const request = { _tag: "ListSkills", workspacePath: "/repo" } as const;
    const first = client.request(request);
    const second = client.request(reversedKeysOf(request));
    expect(requestsSent()).toHaveLength(1);
    await answer("1", skill("once"));
    await expect(Promise.all([first, second])).resolves.toEqual([skill("once"), skill("once")]);
    client.close();
  });
});
