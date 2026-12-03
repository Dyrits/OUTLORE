import type { Realm, RealmTheme } from "@outlore/contracts";
import { act, createElement } from "react";
import { afterEach, describe, expect, it } from "vitest";
import type { ServiceClient } from "../../src/foundation/client";
import { type CustomTheme, defaultCustomThemeOf } from "../../src/realms/appearance/themeEditorRules";
import { useThemeUndo } from "../../src/realms/appearance/useThemeUndo";
import { useSentValue } from "../../src/settings/useSentValue";
import { connectFakeHost, flush, makeRealm } from "../fixtures/fakeRealmHost";
import { createStandInRoot, type StandInRoot } from "../fixtures/standInRoot";

const roots: StandInRoot[] = [];

afterEach(() => {
  for (const root of roots.splice(0)) root.unmount();
});

const themeHued = (hue: number): CustomTheme => ({ ...defaultCustomThemeOf("One"), hue });
const first = themeHued(10);
const second = themeHued(20);
const third = themeHued(30);

const useThemeEditing = (client: ServiceClient, realm: Realm) => {
  const save = useSentValue(realm.theme, (theme: RealmTheme) =>
    client.request({ _tag: "UpdateRealm", realmId: realm.id, theme }),
  );
  return { save, undo: useThemeUndo(realm.id, save.value, save.save) };
};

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
    act(() => handleOf().undo.changeTheme(second));
    expect(handleOf().save.value).toBe(second);
    expect(handleOf().save.latest()).toBe(second);
  });

  it("undoes to the theme requested before, not to the one the host still shows", async () => {
    const { handleOf } = await mountEditing();
    act(() => handleOf().undo.changeTheme(second));
    act(() => handleOf().undo.changeTheme(third));
    act(() => handleOf().undo.undo());
    expect(handleOf().save.value).toBe(second);
    act(() => handleOf().undo.undo());
    expect(handleOf().save.value).toBe(first);
  });

  it("keeps the undo history as the host's answers arrive between changes", async () => {
    const { handleOf, host, realm, render, settle } = await mountEditing();
    act(() => handleOf().undo.changeTheme(second));
    await settle(() => host.deferredUpdates[0]?.resolve());
    render({ ...realm, theme: themeHued(20) });
    act(() => handleOf().undo.changeTheme(third));
    act(() => handleOf().undo.undo());
    expect(handleOf().save.value).toEqual(second);
  });

  it("goes back to the host's value when the latest save is refused and says why", async () => {
    const { handleOf, host, settle } = await mountEditing();
    act(() => handleOf().undo.changeTheme(second));
    await settle(() => host.deferredUpdates[0]?.reject("Read-only host"));
    expect(handleOf().save.value).toBe(first);
    expect(handleOf().save.error).toBe("Read-only host");
  });

  it("keeps the latest sent when an earlier save is refused", async () => {
    const { handleOf, host, settle } = await mountEditing();
    act(() => handleOf().undo.changeTheme(second));
    act(() => handleOf().undo.changeTheme(third));
    await settle(() => host.deferredUpdates[0]?.reject("Read-only host"));
    expect(handleOf().save.value).toBe(third);
  });
});
