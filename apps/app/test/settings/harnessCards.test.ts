import type { HarnessInfo } from "@outlore/contracts";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { HarnessCard } from "../../src/settings/harnessCards";
import { harnessLineOf } from "../../src/settings/providerRules";
import { connectHeldHost } from "../fixtures/heldHost";
import { buttonOf, fieldOf, mount, shows } from "../fixtures/mountedScreen";
import { press, typeInto } from "../fixtures/standInPage";

// A provider's card in the Workshop: its head's line and what its head's buttons open (provider-accounts).

const noop = () => {};

const harness = (rest: Partial<HarnessInfo> = {}) =>
  ({ accounts: [], models: [], name: "claude", problem: null, update: null, version: "2.1.4", ...rest }) as HarnessInfo;

const card = async (info: HarnessInfo, onUpdate: () => void = noop) => {
  const list = { harnesses: [] };
  const host = await connectHeldHost({ results: { AddAccount: list } });
  const page = await mount(
    createElement(HarnessCard, {
      client: host.client,
      error: null,
      harness: info,
      isBusy: false,
      isUpdating: false,
      onChanged: noop,
      onError: noop,
      onUpdate,
    }),
  );
  return { host, page };
};

describe("a provider's card", () => {
  it("says it is ready, at which version, and any update on offer", () => {
    expect(harnessLineOf(harness(), false)).toBe("Installed and ready, version 2.1.4");
    expect(harnessLineOf(harness({ update: "2.2.0" }), false)).toBe(
      "Installed and ready, version 2.1.4. Update available: 2.2.0",
    );
    expect(harnessLineOf(harness({ version: null }), false)).toBe("Installed and ready");
    expect(harnessLineOf(harness({ problem: "Not found." }), false)).toBe("Not ready");
    expect(harnessLineOf(harness({ problem: "Not found." }), true)).toBe("Installing…");
    expect(harnessLineOf(harness({ update: "2.2.0" }), true)).toBe("Updating…");
  });

  it("opens one new account form at a time from its head, and Cancel closes it", async () => {
    const { page } = await card(harness());
    press(buttonOf(page, "+ Add account"));
    expect(fieldOf(page, "New Claude Code account name")).toBeDefined();
    press(buttonOf(page, "+ Add API key account"));
    expect(fieldOf(page, "Name of the API key account")).toBeDefined();
    expect(() => fieldOf(page, "New Claude Code account name")).toThrow();
    press(buttonOf(page, "Cancel"));
    expect(() => fieldOf(page, "Name of the API key account")).toThrow();
  });

  it("sends a new API key account for the first provider offered, under its name when none is typed", async () => {
    const { host, page } = await card(harness());
    press(buttonOf(page, "+ Add API key account"));
    typeInto(fieldOf(page, "Anthropic API API key"), "secret");
    press(buttonOf(page, "Add account"));
    expect(host.requests()).toMatchObject([{ _tag: "AddKeyAccount", label: "Anthropic API", provider: "anthropic" }]);
  });

  it("keeps a form opened since when an earlier account is added", async () => {
    const { host, page } = await card(harness());
    press(buttonOf(page, "+ Add account"));
    typeInto(fieldOf(page, "New Claude Code account name"), "Work");
    press(buttonOf(page, "Add account"));
    press(buttonOf(page, "+ Add API key account"));
    await host.confirmAll();
    expect(fieldOf(page, "Name of the API key account")).toBeDefined();
  });

  it("sends one new account at a time, also after its form is cancelled and opened again", async () => {
    const { host, page } = await card(harness());
    press(buttonOf(page, "+ Add account"));
    typeInto(fieldOf(page, "New Claude Code account name"), "Work");
    press(buttonOf(page, "Add account"));
    press(buttonOf(page, "Cancel"));
    press(buttonOf(page, "+ Add account"));
    typeInto(fieldOf(page, "New Claude Code account name"), "Work");
    press(buttonOf(page, "Add account"));
    expect(host.sent()).toEqual(["AddAccount"]);
    await host.confirmAll();
    press(buttonOf(page, "+ Add account"));
    typeInto(fieldOf(page, "New Claude Code account name"), "Home");
    press(buttonOf(page, "Add account"));
    expect(host.sent()).toEqual(["AddAccount", "AddAccount"]);
  });

  it("sends Update for a harness with a newer version on offer", async () => {
    let updates = 0;
    const { page } = await card(harness({ update: "2.2.0" }), () => {
      updates += 1;
    });
    press(buttonOf(page, "Update"));
    expect(updates).toBe(1);
  });

  it("offers no added account where only the computer's sign-in works, and no button on a harness that cannot run", async () => {
    const { page: own } = await card(harness({ supportsAddedAccounts: false }));
    expect(shows(own, "Uses this computer's sign-in only.")).toBe(true);
    expect(() => buttonOf(own, "+ Add account")).toThrow();
    const { page: broken } = await card(harness({ problem: "Not found." }));
    expect(() => buttonOf(broken, "+ Add account")).toThrow();
    expect(buttonOf(broken, "Install")).toBeDefined();
  });
});
