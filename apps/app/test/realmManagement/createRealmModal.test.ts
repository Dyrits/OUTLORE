import { HostId } from "@outlore/contracts";
import { act, createElement, type ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { CreateRealmModal } from "../../src/realmManagement/createRealmModal";
import { connectHeldHost } from "../fixtures/heldHost";
import { buttonOf, fieldOf, mount, shows } from "../fixtures/mountedScreen";
import { press, propsOf, typeInto } from "../fixtures/standInPage";

// The web's Modal draws nothing outside a browser, so the dialog is drawn in place here.
vi.mock("react-native", async (original) => ({
  ...(await original<typeof import("react-native")>()),
  Modal: ({ children }: { readonly children: ReactNode }) => children,
}));

const hosts = [
  { key: "held-host", label: "Studio", name: "Studio" },
  { key: "laptop", label: "Laptop", name: "Laptop" },
];

const open = async () => {
  const host = await connectHeldHost();
  const calls: string[] = [];
  const page = await mount(
    createElement(CreateRealmModal, {
      client: host.client,
      connectionFailure: null,
      hostId: HostId.make("held-host"),
      hosts,
      onAddHost: () => calls.push("add"),
      onCancel: () => calls.push("cancel"),
      onChooseHost: (hostId) => calls.push(`choose ${hostId}`),
    }),
  );
  return { calls, host, page };
};

describe("the New Realm dialog", () => {
  it("offers the computers as one choice, another one to add, and a way out", async () => {
    const { calls, page } = await open();
    const radios = page.select((element) => element.getAttribute("role") === "radio");
    expect(radios.map((radio) => radio.textContent)).toEqual(["Studio", "Laptop"]);
    await act(async () => press(buttonOf(page, "Add a host")));
    await act(async () => press(buttonOf(page, "Laptop")));
    // The backdrop is labelled Cancel too: this presses the button that reads it.
    const [cancel] = page.select((element) => "onClick" in propsOf(element) && element.textContent === "Cancel");
    if (cancel === undefined) throw new Error("No button reads Cancel.");
    await act(async () => press(cancel));
    expect(calls).toEqual(["add", "choose laptop", "cancel"]);
  });

  it("keeps the theme folded until it is asked for", async () => {
    const { page } = await open();
    expect(shows(page, "Appearance · light, dark, or the system's")).toBe(false);
    await act(async () => press(buttonOf(page, "Theme and Look")));
    expect(shows(page, "Appearance · light, dark, or the system's")).toBe(true);
  });

  it("creates the Realm named, on the chosen computer", async () => {
    const { host, page } = await open();
    await act(async () => press(buttonOf(page, "Studio")));
    typeInto(fieldOf(page, "Realm name"), "Forge");
    await act(async () => press(buttonOf(page, "Create Realm")));
    expect(host.requests()).toEqual([expect.objectContaining({ _tag: "CreateRealm", name: "Forge" })]);
    // The send is held outside the dialog: answered here, so the next test starts with none on its way.
    await host.refuseAll();
  });

  it("holds the computers while the Realm is being made", async () => {
    const { host, page } = await open();
    typeInto(fieldOf(page, "Realm name"), "Keep");
    await act(async () => press(buttonOf(page, "Create Realm")));
    const radios = page.select((element) => element.getAttribute("role") === "radio");
    expect(radios.map((radio) => radio.getAttribute("aria-disabled"))).toEqual(["true", "true"]);
    expect(radios.map((radio) => radio.getAttribute("tabindex"))).toEqual(["-1", "-1"]);
    const [group] = page.select((element) => element.getAttribute("role") === "radiogroup");
    expect(group === undefined ? "no group" : propsOf(group).onKeyDown).toBeUndefined();
    await host.refuseAll();
  });
});
