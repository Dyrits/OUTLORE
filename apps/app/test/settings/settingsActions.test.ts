import { AccountId, type AccountStatus, BudgetStopId, type Realm, RealmId } from "@outlore/contracts";
import { act, createElement } from "react";
import { describe, expect, it, vi } from "vitest";
import { BudgetEditor } from "../../src/editors/budgetEditor";
import { BudgetStopCard } from "../../src/editors/budgetStop";
import { PermissionsScreen } from "../../src/editors/permissions";
import { AccountBudgetsCard } from "../../src/settings/accountBudgetsCard";
import { AccountRow } from "../../src/settings/accountRows";
import { BrowsableRootsCard } from "../../src/settings/browsableRootsCard";
import { ComputerNameCard } from "../../src/settings/computerNameCard";
import { HarnessCard } from "../../src/settings/harnessCards";
import { RealmIdentityCard } from "../../src/settings/realmIdentityCard";
import { RelayChoice } from "../../src/settings/relayChoice";
import { RemoteAccessCard } from "../../src/settings/remoteAccessCard";
import { choose } from "../fixtures/channelListHost";
import { connectHeldHost } from "../fixtures/heldHost";
import { buttonOf, fieldOf, mount, pressTwice, shows } from "../fixtures/mountedScreen";
import { creditBudget, remoteAccess } from "../fixtures/settingsReads";
import { press, propsOf, typeInto } from "../fixtures/standInPage";

// An owner's action in the settings and the editors is sent once however fast it is pressed again.

const noop = () => {};

// The crest gallery loads images the stand-in page cannot, and renaming does not touch it.
vi.mock("../../src/crest", async (original) => ({
  ...(await original<typeof import("../../src/crest")>()),
  CrestSetGallery: () => null,
}));

const folders = { folders: [], parent: null, path: null };

const account = {
  detail: null,
  id: AccountId.make("work"),
  label: "Work",
  signIn: "SignedIn",
} as unknown as AccountStatus;

describe("acting in the settings and the editors", () => {
  it("adds an account once, and passes a refusal up", async () => {
    const host = await connectHeldHost();
    const errors: Array<string | null> = [];
    const page = await mount(
      createElement(HarnessCard, {
        client: host.client,
        error: null,
        harness: { accounts: [], models: [], name: "claude", problem: null, update: null, version: null },
        isBusy: false,
        isUpdating: false,
        onChanged: noop,
        onError: (message) => errors.push(message),
        onUpdate: noop,
      }),
    );
    press(buttonOf(page, "+ Add account"));
    typeInto(fieldOf(page, "New Claude Code account name"), "Work");
    pressTwice(page, "Add account");
    expect(host.sent()).toEqual(["AddAccount"]);
    await host.refuseAll();
    expect(errors).toEqual(["Not now."]);
  });

  it("renames an account once", async () => {
    const host = await connectHeldHost();
    const page = await mount(
      createElement(AccountRow, {
        account,
        client: host.client,
        harness: "claude",
        onChanged: noop,
        onError: noop,
      }),
    );
    choose(fieldOf(page, "More for Claude Code account Work"), "Rename");
    typeInto(fieldOf(page, "Name of the Claude Code account Work"), "Home");
    pressTwice(page, "Save");
    expect(host.sent()).toEqual(["RenameAccount"]);
  });

  it("adds a credit once", async () => {
    const host = await connectHeldHost({ reads: { ReadAccountBudgets: [creditBudget] } });
    const page = await mount(createElement(AccountBudgetsCard, { client: host.client }));
    typeInto(fieldOf(page, "Credit to add, in dollars"), "5");
    pressTwice(page, "Add credit");
    expect(host.sent()).toEqual(["AddCredit"]);
    await host.refuseAll();
    expect(shows(page, "Not now.")).toBe(true);
  });

  it("stops at a budget once", async () => {
    const host = await connectHeldHost();
    const stop = { id: BudgetStopId.make("stop"), reachedAt: 1_000, scope: "Mission" };
    const page = await mount(
      createElement(BudgetStopCard, { client: host.client, onRaise: noop, stop: stop as never }),
    );
    pressTwice(page, "Stop");
    expect(host.sent()).toEqual(["StopAtBudget"]);
    await host.refuseAll();
    expect(shows(page, "Not now.")).toBe(true);
  });

  it("saves a budget once, and shows why it was refused", async () => {
    const refusals: Array<(reason: Error) => void> = [];
    const page = await mount(
      createElement(BudgetEditor, {
        limits: { cost: null, tokens: null },
        onSave: () => new Promise((_resolve, reject) => refusals.push(reject)),
      }),
    );
    pressTwice(page, "Save budget");
    expect(refusals).toHaveLength(1);
    await act(async () => refusals[0]?.(new Error("Not now.")));
    expect(shows(page, "Not now.")).toBe(true);
  });

  it("removes a standing permission once", async () => {
    const permission = {
      createdAt: 1_000,
      id: "permission",
      missionId: null,
      missionTitle: null,
      pattern: "git push *",
      sentence: "Push code",
      workspaceId: null,
      workspaceName: null,
    };
    const host = await connectHeldHost({
      reads: {
        ListMissions: { missions: [] },
        ReadPermissions: { defaultMode: "Auto", history: [], permissions: [permission], sandboxProblem: null },
      },
    });
    const page = await mount(createElement(PermissionsScreen, { client: host.client, onBack: noop }));
    pressTwice(page, "Remove");
    expect(host.sent()).toEqual(["RemovePermission"]);
    await host.refuseAll();
    expect(shows(page, "Not now.")).toBe(true);
  });

  it("asks for one pairing code and disconnects a device once", async () => {
    const host = await connectHeldHost({
      reads: {
        ReadRemoteAccess: remoteAccess,
        ReadSettings: { shouldAllowRemoteTerminals: false },
      },
    });
    const page = await mount(createElement(RemoteAccessCard, { client: host.client }));
    pressTwice(page, "Pair a device");
    expect(host.sent()).toEqual(["CreatePairingCode"]);
    await host.refuseAll();
    expect(shows(page, "Not now.")).toBe(true);
    pressTwice(page, "Disconnect");
    expect(host.sent()).toEqual(["CreatePairingCode", "DisconnectDevice"]);
  });

  it("opens a folder to search once, and empties the box once it is added", async () => {
    const host = await connectHeldHost({ reads: { BrowseFolders: folders }, results: { AddBrowsableRoot: folders } });
    const page = await mount(createElement(BrowsableRootsCard, { client: host.client }));
    const box = fieldOf(page, "Folder to open to Outlore");
    typeInto(box, "/work");
    pressTwice(page, "Add folder");
    expect(host.sent()).toEqual(["AddBrowsableRoot"]);
    await host.confirmAll();
    expect(box.value).toBe("");
  });

  it("renames the computer once", async () => {
    const host = await connectHeldHost({ reads: { ReadHostName: "desk" }, results: { RenameHost: "tower" } });
    let renamed = 0;
    const page = await mount(
      createElement(ComputerNameCard, {
        client: host.client,
        onRenamed: () => {
          renamed += 1;
        },
      }),
    );
    typeInto(fieldOf(page, "Computer name"), "tower");
    pressTwice(page, "Rename");
    expect(host.sent()).toEqual(["RenameHost"]);
    await host.confirmAll();
    expect(renamed).toBe(1);
  });

  it("renames a Realm once", async () => {
    const host = await connectHeldHost();
    const realm = { crest: { number: 1 }, id: RealmId.make("realm"), name: "Forge" } as unknown as Realm;
    const page = await mount(createElement(RealmIdentityCard, { client: host.client, realm }));
    typeInto(fieldOf(page, "Realm name"), "Anvil");
    pressTwice(page, "Rename");
    expect(host.sent()).toEqual(["UpdateRealm"]);
    await host.refuseAll();
    expect(shows(page, "Not now.")).toBe(true);
  });

  it("returns to the shared relay once", async () => {
    const host = await connectHeldHost();
    const view = { isOwnRelay: true, relayOrigin: "https://relay.example", webAppUrl: "https://app.example" };
    const page = await mount(createElement(RelayChoice, { client: host.client, deviceCount: 0, view: view as never }));
    pressTwice(page, "Use the shared relay");
    expect(host.sent()).toEqual(["UseSharedRelay"]);
    await host.refuseAll();
    expect(shows(page, "Not now.")).toBe(true);
  });

  it.each([
    ["Allow paired devices", "Allow terminals from paired devices"],
    ["Allow terminals from paired devices", "Allow paired devices"],
  ])("shows the refusal of %s although %s was flipped before it arrived", async (first, second) => {
    const host = await connectHeldHost({
      reads: { ReadRemoteAccess: remoteAccess, ReadSettings: { shouldAllowRemoteTerminals: false } },
    });
    const page = await mount(createElement(RemoteAccessCard, { client: host.client }));
    const flip = (label: string) => {
      const { onChange } = propsOf(fieldOf(page, label));
      act(() => {
        (onChange as (event: unknown) => void)({ nativeEvent: { target: { checked: true } } });
      });
    };
    flip(first);
    flip(second);
    expect(host.sent()).toHaveLength(2);
    await host.refuseAll(1);
    expect(shows(page, "Not now.")).toBe(true);
  });

  it.each(["Allow paired devices", "Allow terminals from paired devices"])(
    "sends every flip of %s, although one is still on its way",
    async (label) => {
      const host = await connectHeldHost({
        reads: { ReadRemoteAccess: remoteAccess, ReadSettings: { shouldAllowRemoteTerminals: false } },
      });
      const page = await mount(createElement(RemoteAccessCard, { client: host.client }));
      for (const checked of [true, false]) {
        const { onChange } = propsOf(fieldOf(page, label));
        act(() => {
          (onChange as (event: unknown) => void)({ nativeEvent: { target: { checked } } });
        });
      }
      expect(host.sent()).toHaveLength(2);
    },
  );
});
