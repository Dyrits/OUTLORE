import { describe, expect, it } from "vitest";
import { createOwnerAction, type OwnerActionState } from "../../src/foundation/ownerAction";

const deferred = <Value>() => {
  let resolve: (value: Value) => void = () => {};
  let reject: (reason: unknown) => void = () => {};
  const promise = new Promise<Value>((answer, refuse) => {
    resolve = answer;
    reject = refuse;
  });
  return { promise, reject, resolve };
};

describe("running an owner action", () => {
  it("publishes pending state while work runs and returns the settled value", async () => {
    const states: OwnerActionState[] = [];
    const action = createOwnerAction((next) => states.push(next));
    const first = deferred<string>();
    const pending = action.run(() => first.promise);
    expect(action.state()).toEqual({ error: null, isPending: true });
    first.resolve("saved");
    await expect(pending).resolves.toEqual({ _tag: "Done", value: "saved" });
    expect(action.state()).toEqual({ error: null, isPending: false });
    expect(states).toEqual([
      { error: null, isPending: true },
      { error: null, isPending: false },
    ]);
  });

  it("drops concurrent calls in single-flight mode without starting them", async () => {
    let started = 0;
    const action = createOwnerAction(() => {});
    const first = deferred<string>();
    const firstRun = action.run(() => {
      started += 1;
      return first.promise;
    });
    const secondRun = action.run(() => {
      started += 1;
      return Promise.resolve("second");
    });
    expect(started).toBe(1);
    await expect(secondRun).resolves.toEqual({ _tag: "Ignored" });
    first.resolve("first");
    await expect(firstRun).resolves.toEqual({ _tag: "Done", value: "first" });
  });

  it("formats rejections into error state and clears them via clearError", async () => {
    const action = createOwnerAction(() => {});
    const failed = await action.run(() => Promise.reject(new Error("Read-only host")));
    expect(failed).toEqual({ _tag: "Failed", error: "Read-only host" });
    expect(action.state()).toEqual({ error: "Read-only host", isPending: false });
    action.clearError();
    expect(action.state()).toEqual({ error: null, isPending: false });
  });

  it("clears a prior error as soon as a retry begins", async () => {
    const action = createOwnerAction(() => {});
    await action.run(() => Promise.reject(new Error("Offline")));
    expect(action.state().error).toBe("Offline");
    const next = deferred<string>();
    const retry = action.run(() => next.promise);
    expect(action.state()).toEqual({ error: null, isPending: true });
    next.resolve("ok");
    await retry;
    expect(action.state()).toEqual({ error: null, isPending: false });
  });

  it("recovers cleanly when work throws synchronously", async () => {
    const action = createOwnerAction(() => {});
    const outcome = await action.run(() => {
      throw new Error("Bad input");
    });
    expect(outcome).toEqual({ _tag: "Failed", error: "Bad input" });
    expect(action.state()).toEqual({ error: "Bad input", isPending: false });
    await expect(action.run(() => Promise.resolve("recovered"))).resolves.toEqual({
      _tag: "Done",
      value: "recovered",
    });
  });

  it("ignores stale errors from superseded calls in latest-wins mode", async () => {
    const states: OwnerActionState[] = [];
    const action = createOwnerAction((next) => states.push(next), { concurrency: "latest" });
    const first = deferred<string>();
    const second = deferred<string>();
    const firstRun = action.run(() => first.promise);
    const secondRun = action.run(() => second.promise);
    first.reject(new Error("Stale failure"));
    await expect(firstRun).resolves.toEqual({ _tag: "Ignored" });
    expect(action.state()).toEqual({ error: null, isPending: true });
    second.resolve("fresh");
    await expect(secondRun).resolves.toEqual({ _tag: "Done", value: "fresh" });
    expect(action.state()).toEqual({ error: null, isPending: false });
    expect(states).toEqual([
      { error: null, isPending: true },
      { error: null, isPending: false },
    ]);
  });

  it("ignores stale successes from superseded calls in latest-wins mode", async () => {
    const action = createOwnerAction(() => {}, { concurrency: "latest" });
    const first = deferred<string>();
    const second = deferred<string>();
    const firstRun = action.run(() => first.promise);
    const secondRun = action.run(() => second.promise);
    first.resolve("stale");
    await expect(firstRun).resolves.toEqual({ _tag: "Ignored" });
    expect(action.state()).toEqual({ error: null, isPending: true });
    second.resolve("fresh");
    await expect(secondRun).resolves.toEqual({ _tag: "Done", value: "fresh" });
    expect(action.state()).toEqual({ error: null, isPending: false });
  });

  it("stays pending until an earlier superseded call settles when a newer call finishes first", async () => {
    const action = createOwnerAction(() => {}, { concurrency: "latest" });
    const first = deferred<string>();
    const second = deferred<string>();
    const firstRun = action.run(() => first.promise);
    const secondRun = action.run(() => second.promise);
    second.resolve("fresh");
    await expect(secondRun).resolves.toEqual({ _tag: "Done", value: "fresh" });
    expect(action.state()).toEqual({ error: null, isPending: true });
    first.reject(new Error("Stale"));
    await expect(firstRun).resolves.toEqual({ _tag: "Ignored" });
    expect(action.state()).toEqual({ error: null, isPending: false });
  });

  it("suppresses state updates and returns Ignored after dispose", async () => {
    const states: OwnerActionState[] = [];
    const action = createOwnerAction((next) => states.push(next));
    const pending = deferred<string>();
    const running = action.run(() => pending.promise);
    action.dispose();
    pending.resolve("too late");
    await expect(running).resolves.toEqual({ _tag: "Ignored" });
    let hasRunAfterDispose = false;
    await expect(
      action.run(() => {
        hasRunAfterDispose = true;
        return Promise.resolve("after");
      }),
    ).resolves.toEqual({ _tag: "Ignored" });
    expect(hasRunAfterDispose).toBe(false);
    expect(states).toEqual([{ error: null, isPending: true }]);
  });
});
