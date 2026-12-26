import type { ConnectorCard, HarnessList, RemoteAccessView } from "@outlore/contracts";
import { describe, expect, it } from "vitest";
import { settingsSections } from "../../src/settings/settingsSections";
import { type WorkshopFacts, workshopNoteOf } from "../../src/shell/workshopNotes";

const unread: WorkshopFacts = {
  connectors: null,
  harnesses: null,
  permissionMode: undefined,
  realmName: "Iskios",
  remote: null,
};

const harnessOf = (problem: string | null, signIn: string) => ({ accounts: [{ signIn }], problem });
const harnessesOf = (...harnesses: ReadonlyArray<unknown>) => ({ harnesses }) as unknown as HarnessList;
const connectorsOf = (...cards: ReadonlyArray<readonly [string, boolean]>) =>
  cards.map(([state, isEnabled]) => ({ isEnabled, state })) as unknown as ReadonlyArray<ConnectorCard>;
const remoteOf = (isEnabled: boolean, devices: number) =>
  ({ devices: Array.from({ length: devices }, () => ({})), isEnabled }) as unknown as RemoteAccessView;

describe("the notes of the Workshop's list", () => {
  it("say what each section holds before anything is read", () => {
    expect(settingsSections.map((section) => workshopNoteOf(section.id, unread).length > 0)).not.toContain(false);
    expect(workshopNoteOf("providers", unread)).toBe("Accounts for quests and errands");
    expect(workshopNoteOf("companions", unread)).toBe("Presets, backups and permissions");
    expect(workshopNoteOf("remote", unread)).toBe("Paired devices");
    expect(workshopNoteOf("realms", unread)).toBe("Iskios");
  });

  it("count the providers that can run: installed, with an account signed in", () => {
    const harnesses = harnessesOf(
      harnessOf(null, "SignedIn"),
      harnessOf(null, "SignedOut"),
      harnessOf("Not installed.", "SignedIn"),
    );
    expect(workshopNoteOf("providers", { ...unread, harnesses })).toBe("1 ready");
    const silent = harnessesOf(harnessOf(null, "Unknown"), { accounts: [], problem: null });
    expect(workshopNoteOf("providers", { ...unread, harnesses: silent })).toBe("2 ready");
    expect(workshopNoteOf("providers", { ...unread, harnesses: harnessesOf() })).toBe("None ready");
  });

  it("count the connectors that are ready and switched on", () => {
    const connectors = connectorsOf(["Ready", true], ["Ready", false], ["NeedsConnecting", true], ["Ready", true]);
    expect(workshopNoteOf("connectors", { ...unread, connectors })).toBe("2 connected");
    expect(workshopNoteOf("connectors", { ...unread, connectors: [] })).toBe("None connected");
  });

  it("say the default permissions and how remote access stands", () => {
    expect(workshopNoteOf("companions", { ...unread, permissionMode: "Auto" })).toBe(
      "Presets, backups, Auto by default",
    );
    expect(workshopNoteOf("remote", { ...unread, remote: remoteOf(true, 1) })).toBe("On, 1 device");
    expect(workshopNoteOf("remote", { ...unread, remote: remoteOf(true, 2) })).toBe("On, 2 devices");
    expect(workshopNoteOf("remote", { ...unread, remote: remoteOf(false, 2) })).toBe("Off");
  });
});
