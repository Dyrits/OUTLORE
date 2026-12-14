import { act, createElement } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { useOwnerAction } from "../../src/foundation/useOwnerAction";
import { flush } from "../fixtures/fakeRealmHost";
import { createStandInRoot, type StandInRoot } from "../fixtures/standInRoot";

const roots: StandInRoot[] = [];

afterEach(() => {
  for (const root of roots.splice(0)) root.unmount();
});

type ActionHandle = ReturnType<typeof useOwnerAction>;

function ActionProbe({ onHandle }: { readonly onHandle: (handle: ActionHandle) => void }) {
  onHandle(useOwnerAction());
  return null;
}

const mountAction = () => {
  const root = createStandInRoot();
  roots.push(root);
  const handles: ActionHandle[] = [];
  root.render(createElement(ActionProbe, { onHandle: (handle) => handles.push(handle) }));
  const handleOf = () => {
    const latest = handles.at(-1);
    if (latest === undefined) throw new Error("Expected mounted action");
    return latest;
  };
  return { handleOf, handles, root };
};

describe("binding an owner action to a component", () => {
  it("tracks pending state across renders until the action resolves", async () => {
    const { handleOf } = mountAction();
    let release: (value: string) => void = () => {};
    let running: ReturnType<ActionHandle["run"]> | null = null;
    act(() => {
      running = handleOf().run(
        () =>
          new Promise<string>((resolve) => {
            release = resolve;
          }),
      );
    });
    expect(handleOf().isPending).toBe(true);
    await act(async () => {
      release("done");
      await flush();
    });
    expect(handleOf().isPending).toBe(false);
    expect(handleOf().error).toBeNull();
    await expect(running).resolves.toEqual({ _tag: "Done", value: "done" });
  });

  it("renders formatted errors when a mounted action rejects", async () => {
    const { handleOf } = mountAction();
    await act(async () => {
      await handleOf().run(() => Promise.reject(new Error("Host refused")));
      await flush();
    });
    expect(handleOf().isPending).toBe(false);
    expect(handleOf().error).toBe("Host refused");
  });

  it("suppresses in-flight answers and post-unmount calls after unmount", async () => {
    const { handleOf, handles, root } = mountAction();
    let rejectPending: (reason: unknown) => void = () => {};
    let lateRun: ReturnType<ActionHandle["run"]> | null = null;
    const handle = handleOf();
    act(() => {
      lateRun = handle.run(
        () =>
          new Promise<string>((_, reject) => {
            rejectPending = reject;
          }),
      );
    });
    const countBeforeUnmount = handles.length;
    root.unmount();
    rejectPending(new Error("After unmount"));
    await expect(lateRun).resolves.toEqual({ _tag: "Ignored" });
    let hasRunAfterUnmount = false;
    await expect(
      handle.run(() => {
        hasRunAfterUnmount = true;
        return Promise.resolve("late");
      }),
    ).resolves.toEqual({ _tag: "Ignored" });
    expect(hasRunAfterUnmount).toBe(false);
    expect(handles).toHaveLength(countBeforeUnmount);
  });
});
