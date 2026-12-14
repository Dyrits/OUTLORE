import type { Realm, RealmTheme } from "@outlore/contracts";
import { act, createElement } from "react";
import { afterEach, describe, expect, it } from "vitest";
import type { ServiceClient } from "../../src/foundation/client";
import { useSentValue } from "../../src/settings/useSentValue";
import { connectFakeHost, flush, makeRealm } from "../fixtures/fakeRealmHost";
import { createStandInRoot, type StandInRoot } from "../fixtures/standInRoot";

const roots: StandInRoot[] = [];

afterEach(() => {
  for (const root of roots.splice(0)) root.unmount();
});

const first: RealmTheme = { _tag: "Classic", name: "One" };
const second: RealmTheme = { _tag: "Classic", name: "Iskios" };
const third: RealmTheme = { _tag: "Classic", name: "Flexoki" };

const useThemeEditing = (client: ServiceClient, realm: Realm) =>
  useSentValue(realm.theme, (theme: RealmTheme) => client.request({ _tag: "UpdateRealm", realmId: realm.id, theme }));

type Handle = ReturnType<typeof useThemeEditing>;

type ProbeProps = {
  readonly client: ServiceClient;
  readonly onHandle: (handle: Handle) => void;
  readonly realm: Realm;
};

// A component that draws nothing, which hands each render's editing state to the test.
function Probe({ client, onHandle, realm }: ProbeProps) {
  onHandle(useThemeEditing(client, realm));
  return null;
}

const mountEditing = async () => {
  const realm = makeRealm({ id: "lab", name: "Lab", theme: first });
  const host = await connectFakeHost(null, [realm], { shouldDeferUpdate: true });
  const root = createStandInRoot();
  roots.push(root);
  const handles: Handle[] = [];
  const onHandle = (handle: Handle) => {
    handles.push(handle);
  };
  const render = (next: Realm) => root.render(createElement(Probe, { client: host.client, onHandle, realm: next }));
  render(realm);
  const handleOf = (): Handle => {
    const handle = handles.at(-1);
    if (handle === undefined) throw new Error("Expected a mounted hook");
    return handle;
  };
  const settle = async (work: () => void) => {
    await act(async () => {
      work();
      await flush();
    });
  };
  return { handleOf, host, realm, render, settle };
};

describe("editing a Realm's value before the host's answer shows", () => {
  it("shows the latest sent and bases the next edit on it", async () => {
    const { handleOf } = await mountEditing();
    act(() => handleOf().save(second));
    expect(handleOf().value).toBe(second);
    expect(handleOf().latest()).toBe(second);
  });

  it("goes back to the host's value when the latest save is refused and says why", async () => {
    const { handleOf, host, settle } = await mountEditing();
    act(() => handleOf().save(second));
    await settle(() => host.deferredUpdates[0]?.reject("Read-only host"));
    expect(handleOf().value).toBe(first);
    expect(handleOf().error).toBe("Read-only host");
  });

  it("keeps the latest sent and ignores the stale error when an earlier save is refused", async () => {
    const { handleOf, host, settle } = await mountEditing();
    act(() => handleOf().save(second));
    act(() => handleOf().save(third));
    await settle(() => host.deferredUpdates[0]?.reject("Read-only host"));
    expect(handleOf().value).toBe(third);
    expect(handleOf().error).toBeNull();
  });

  it("shows the host's value again once its answer reaches the screen", async () => {
    const { handleOf, host, realm, render, settle } = await mountEditing();
    act(() => handleOf().save(second));
    await settle(() => host.deferredUpdates[0]?.resolve());
    render({ ...realm, theme: third });
    expect(handleOf().value).toBe(third);
  });
});
