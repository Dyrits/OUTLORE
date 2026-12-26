import { createElement } from "react";
import { describe, expect, it, vi } from "vitest";
import { defaultRealmCard } from "../../src/realms/realmCards";
import { PhoneWorkshop } from "../../src/shell/phoneWorkshop";
import { connectHeldHost } from "../fixtures/heldHost";
import { buttonOf, mount, shows } from "../fixtures/mountedScreen";
import { hostSettings, remoteAccess } from "../fixtures/settingsReads";
import { press } from "../fixtures/standInPage";

// A narrow window's Workshop: the sections in grouped rows, each with how it stands (the redesign, batch 8).

describe("the phone's Workshop list", () => {
  it("groups the sections and opens the pressed one", async () => {
    const onChoose = vi.fn();
    const harness = { accounts: [], models: [], name: "claude", problem: null, update: null, version: "1.0.0" };
    const reads = {
      ListConnectors: [],
      ListHarnesses: { harnesses: [harness] },
      ReadRemoteAccess: remoteAccess,
      ReadSettings: hostSettings,
    };
    const host = await connectHeldHost({ reads });
    const page = await mount(createElement(PhoneWorkshop, { client: host.client, onChoose }));
    for (const group of ["This app", "Agents", "Computer"]) expect(shows(page, group)).toBe(true);
    expect(shows(page, "Reserves")).toBe(false);
    press(buttonOf(page, "Connectors. None connected"));
    press(buttonOf(page, "Providers. 1 ready"));
    expect(buttonOf(page, "Remote access. On, 1 device")).toBeDefined();
    expect(buttonOf(page, "Companions. Presets, backups, Supervised by default")).toBeDefined();
    expect(buttonOf(page, `Realms. ${defaultRealmCard.name}`)).toBeDefined();
    expect(onChoose.mock.calls).toEqual([["connectors"], ["providers"]]);
  });

  it("stops saying how a section stands once its read fails", async () => {
    const reads = { ListConnectors: [], ReadRemoteAccess: remoteAccess, ReadSettings: hostSettings };
    const host = await connectHeldHost({ reads });
    const page = await mount(createElement(PhoneWorkshop, { client: host.client, onChoose: vi.fn() }));
    expect(buttonOf(page, "Remote access. On, 1 device")).toBeDefined();
    await host.answerReads({ ListConnectors: undefined, ReadRemoteAccess: undefined, ReadSettings: undefined });
    await host.refuseAll();
    expect(buttonOf(page, "Remote access. Paired devices")).toBeDefined();
    expect(buttonOf(page, "Connectors. Tools quests can use")).toBeDefined();
    expect(buttonOf(page, "Companions. Presets, backups and permissions")).toBeDefined();
    expect(buttonOf(page, "Providers. Accounts for quests and errands")).toBeDefined();
  });
});
