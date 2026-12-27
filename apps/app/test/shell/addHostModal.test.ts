import { act, createElement, type ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { AddHostModal } from "../../src/shell/addHostModal";
import { buttonOf, fieldOf, mount, shows } from "../fixtures/mountedScreen";
import { press, propsOf, typeInto } from "../fixtures/standInPage";

// The web's Modal draws nothing outside a browser, so the dialog is drawn in place here.
vi.mock("react-native", async (original) => ({
  ...(await original<typeof import("react-native")>()),
  Modal: ({ children }: { readonly children: ReactNode }) => children,
}));

const open = async (isRequired: boolean) => {
  const paired: Array<readonly [string, string]> = [];
  let cancels = 0;
  const page = await mount(
    createElement(AddHostModal, {
      computerName: "Pocket",
      deviceNoun: "phone",
      isRequired,
      onCancel: () => {
        cancels += 1;
      },
      onPair: (code, deviceName) => {
        paired.push([code, deviceName]);
        return Promise.reject(new Error("That code has expired."));
      },
    }),
  );
  return { cancels: () => cancels, page, paired };
};

describe("pairing with a host", () => {
  it("is the whole screen of a device with no host, with no way out", async () => {
    const { page } = await open(true);
    expect(shows(page, "Connect to your computer")).toBe(true);
    expect(page.select((element) => element.getAttribute("aria-label") === "Cancel")).toHaveLength(0);
    expect(shows(page, "Cancel")).toBe(false);
  });

  it("pairs with the pasted code under this device's name, and says why it could not", async () => {
    const { page, paired } = await open(true);
    typeInto(fieldOf(page, "Pairing code or link"), " outlore1-abc ");
    await act(async () => press(buttonOf(page, "Pair")));
    expect(paired).toEqual([["outlore1-abc", "Pocket"]]);
    expect(shows(page, "That code has expired.")).toBe(true);
  });

  it("is a dialog that can be left once there is a host", async () => {
    const { cancels, page } = await open(false);
    expect(shows(page, "Add a host")).toBe(true);
    expect(shows(page, "Connect to your computer")).toBe(false);
    // The backdrop is labelled Cancel too: this presses the button that reads it.
    const [cancel] = page.select((element) => "onClick" in propsOf(element) && element.textContent === "Cancel");
    if (cancel === undefined) throw new Error("No button reads Cancel.");
    await act(async () => press(cancel));
    expect(cancels()).toBe(1);
  });
});
