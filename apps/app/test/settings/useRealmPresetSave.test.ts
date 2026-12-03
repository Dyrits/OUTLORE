import type { CompanionPresets, Realm } from "@outlore/contracts";
import { act, createElement } from "react";
import { afterEach, describe, expect, it } from "vitest";
import type { ServiceClient } from "../../src/foundation/client";
import { withTierStackOf } from "../../src/settings/realmPresetRules";
import { useRealmPresetSave } from "../../src/settings/useRealmPresetSave";
import { connectFakeHost, flush, makeRealm } from "../fixtures/fakeRealmHost";
import { createStandInRoot, type StandInRoot } from "../fixtures/standInRoot";

const roots: StandInRoot[] = [];

afterEach(() => {
  for (const root of roots.splice(0)) root.unmount();
});

const presetsNamed = (name: string): CompanionPresets => ({
  custom: [
    { name, stack: { accountId: null, backups: [], effort: "high", harness: "claude", model: "claude-opus-5-5" } },
  ],
  tierNames: {},
});

type Handle = ReturnType<typeof useRealmPresetSave>;

type ProbeProps = {
  readonly client: ServiceClient;
  readonly onHandle: (handle: Handle) => void;
  readonly realm: Realm;
};

// A component that draws nothing, which hands each render's save to the test.
function Probe({ client, onHandle, realm }: ProbeProps) {
  onHandle(useRealmPresetSave(client, realm));
  return null;
}

const mountSave = (client: ServiceClient, initial: Realm) => {
  const root = createStandInRoot();
  roots.push(root);
  const handles: Handle[] = [];
  const onHandle = (handle: Handle) => {
    handles.push(handle);
  };
  const render = (realm: Realm) => root.render(createElement(Probe, { client, onHandle, realm }));
  render(initial);
  const handleOf = (): Handle => {
    const handle = handles.at(-1);
    if (handle === undefined) throw new Error("Expected a mounted hook");
    return handle;
  };
  return { handleOf, render };
};

describe("editing a Realm's presets before the host's answer shows", () => {
  it("bases the next edit on the presets already sent, so two quick edits both land", async () => {
    const host = await connectFakeHost(null, [makeRealm({ id: "lab", name: "Lab" })], { shouldDeferUpdate: true });
    const realm = makeRealm({ id: "lab", name: "Lab" });
    const { handleOf } = mountSave(host.client, realm);
    const first = presetsNamed("Light");
    act(() => handleOf().save(first));
    expect(handleOf().presets()).toBe(first);
    const second = presetsNamed("Heavy");
    act(() => handleOf().save(second));
    expect(handleOf().presets()).toBe(second);
    await flush();
    expect(host.requests.filter((request) => request._tag === "UpdateRealm")).toHaveLength(2);
  });

  it("goes back to the host's presets once they show", async () => {
    const host = await connectFakeHost(null, [makeRealm({ id: "lab", name: "Lab" })]);
    const realm = makeRealm({ id: "lab", name: "Lab" });
    const { handleOf, render } = mountSave(host.client, realm);
    act(() => handleOf().save(presetsNamed("Light")));
    await act(flush);
    const shown = presetsNamed("Light");
    render({ ...realm, presets: shown });
    expect(handleOf().presets()).toBe(shown);
  });

  it("goes back to the host's presets when the save is refused and shows the refusal", async () => {
    const host = await connectFakeHost(null, [makeRealm({ id: "lab", name: "Lab" })], { shouldRejectUpdate: true });
    const realm = makeRealm({ id: "lab", name: "Lab" });
    const { handleOf } = mountSave(host.client, realm);
    act(() => handleOf().save(presetsNamed("Light")));
    await act(flush);
    expect(handleOf().presets()).toBeNull();
    expect(handleOf().error).not.toBeNull();
  });

  it("shows the presets already sent, so the editors are drawn from them", async () => {
    const host = await connectFakeHost(null, [makeRealm({ id: "lab", name: "Lab" })], { shouldDeferUpdate: true });
    const { handleOf } = mountSave(host.client, makeRealm({ id: "lab", name: "Lab" }));
    const sent = presetsNamed("Light");
    act(() => handleOf().save(sent));
    expect(handleOf().shownPresets).toBe(sent);
  });

  it("keeps a later save held when an earlier one is refused while it is on its way", async () => {
    const host = await connectFakeHost(null, [makeRealm({ id: "lab", name: "Lab" })], { shouldDeferUpdate: true });
    const { handleOf } = mountSave(host.client, makeRealm({ id: "lab", name: "Lab" }));
    const second = presetsNamed("Heavy");
    act(() => handleOf().save(presetsNamed("Light")));
    act(() => handleOf().save(second));
    await act(async () => {
      host.deferredUpdates[0]?.reject();
      await flush();
    });
    expect(handleOf().presets()).toBe(second);
    expect(handleOf().shownPresets).toBe(second);
    expect(handleOf().error).not.toBeNull();
  });

  it("sends both tier edits in the second request when the first has not shown yet", async () => {
    const host = await connectFakeHost(null, [makeRealm({ id: "lab", name: "Lab" })], { shouldDeferUpdate: true });
    const { handleOf } = mountSave(host.client, makeRealm({ id: "lab", name: "Lab" }));
    const stack = {
      accountId: null,
      backups: [],
      effort: "high",
      harness: "claude",
      model: "claude-opus-5-5",
    } as const;
    act(() => handleOf().save(withTierStackOf(handleOf().presets(), "Light", stack)));
    act(() => handleOf().save(withTierStackOf(handleOf().presets(), "Balanced", stack)));
    await flush();
    const names = host.deferredUpdates[1]?.change.presets?.custom.map((preset) => preset.name);
    expect(names).toEqual(["Light", "Balanced"]);
  });
});
