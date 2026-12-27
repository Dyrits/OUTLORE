import { act, createElement } from "react";
import { describe, expect, it } from "vitest";
import { BudgetEditor } from "../../src/editors/budgetEditor";
import { AccountBudgetsCard } from "../../src/settings/accountBudgetsCard";
import { HarnessCard } from "../../src/settings/harnessCards";
import { RelayChoice } from "../../src/settings/relayChoice";
import { RemoteAccessCard } from "../../src/settings/remoteAccessCard";
import { connectHeldHost } from "../fixtures/heldHost";
import { buttonOf, fieldOf, mount, shows } from "../fixtures/mountedScreen";
import { creditBudget, remoteAccess } from "../fixtures/settingsReads";
import { press, propsOf, typeInto } from "../fixtures/standInPage";

// What follows a settings action once the host answers it, and the switches, which are all sent.

const noop = () => {};

const readyHarness = {
  accounts: [],
  models: [],
  name: "claude",
  problem: null,
  update: null,
  version: "2.1.4",
} as const;

describe("after a settings action", () => {
  it("closes the name field once the account is added", async () => {
    const list = { harnesses: [] };
    const host = await connectHeldHost({ results: { AddAccount: list } });
    const changed: unknown[] = [];
    const page = await mount(
      createElement(HarnessCard, {
        client: host.client,
        error: null,
        harness: readyHarness,
        isBusy: false,
        isUpdating: false,
        onChanged: (next) => changed.push(next),
        onError: noop,
        onUpdate: noop,
      }),
    );
    press(buttonOf(page, "+ Add account"));
    typeInto(fieldOf(page, "New Claude Code account name"), "Work");
    press(buttonOf(page, "Add account"));
    await host.confirmAll();
    expect(changed).toEqual([list]);
    expect(() => fieldOf(page, "New Claude Code account name")).toThrow();
  });

  it("empties the credit box once the credit is added, and asks for an amount above 0", async () => {
    const host = await connectHeldHost({ reads: { ReadAccountBudgets: [creditBudget] } });
    const page = await mount(createElement(AccountBudgetsCard, { client: host.client }));
    press(buttonOf(page, "Add credit"));
    expect(shows(page, "Write the credit as an amount above 0.")).toBe(true);
    const box = fieldOf(page, "Credit to add, in dollars");
    typeInto(box, "5");
    press(buttonOf(page, "Add credit"));
    expect(shows(page, "Write the credit as an amount above 0.")).toBe(false);
    await host.confirmAll();
    expect(box.value).toBe("");
  });

  it("shows the raised limits once they are saved", async () => {
    const page = await mount(
      createElement(BudgetEditor, { limits: { cost: 10, tokens: null }, onSave: async () => {} }),
    );
    press(buttonOf(page, "Double"));
    await act(async () => {});
    expect(fieldOf(page, "Cost limit").value).toBe("20");
  });

  it("sends every switch, and drops a button's refusal when a switch is flipped", async () => {
    const host = await connectHeldHost({
      reads: {
        ReadRemoteAccess: remoteAccess,
        ReadSettings: { shouldAllowRemoteTerminals: false },
      },
    });
    const page = await mount(createElement(RemoteAccessCard, { client: host.client }));
    press(buttonOf(page, "Pair a device"));
    await host.refuseAll();
    const toggle = fieldOf(page, "Allow terminals from paired devices");
    const { onChange } = propsOf(toggle) as { onChange: (event: unknown) => void };
    const flip = (checked: boolean) => act(async () => onChange({ nativeEvent: { target: { checked } } }));
    await flip(true);
    await flip(false);
    expect(host.sent()).toEqual(["CreatePairingCode", "ChangeSettings", "ChangeSettings"]);
    expect(shows(page, "Not now.")).toBe(false);
  });

  it("deploys an owner's relay once, and closes the form once it is in use", async () => {
    const host = await connectHeldHost({ results: { UseOwnRelay: remoteAccess } });
    const view = { isOwnRelay: false, relayOrigin: "https://relay.example", webAppUrl: "https://app.example" };
    const page = await mount(createElement(RelayChoice, { client: host.client, deviceCount: 0, view: view as never }));
    press(buttonOf(page, "Use my own Cloudflare account"));
    typeInto(fieldOf(page, "Cloudflare API token"), "token");
    const deploy = buttonOf(page, "Deploy and use");
    press(deploy);
    press(deploy);
    expect(host.sent()).toEqual(["UseOwnRelay"]);
    await host.confirmAll();
    expect(shows(page, "Use my own Cloudflare account")).toBe(true);
  });
});
