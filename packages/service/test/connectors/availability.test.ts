import { defaultRealmId, RealmId } from "@outlore/contracts";
import { describe, expect, it } from "vitest";
import {
  type ConnectorChoices,
  isToolOffered,
  isUsableBy,
  noChoices,
  type Standing,
  type Subject,
  type SwitchChoice,
} from "../../src/connectors/availability.ts";

const standing = (changes: Partial<Standing> = {}): Standing => ({
  choices: noChoices,
  isConnected: true,
  isEnabled: true,
  isInstalled: true,
  isRemoving: false,
  ...changes,
});
/** The default Realm's Borderlands' choice, outposts' and quests'; no Realm has a choice. */
const choices = (
  borderlands: SwitchChoice | null,
  outposts: Array<[string, SwitchChoice]> = [],
  quests: Array<[string, SwitchChoice]> = [],
): ConnectorChoices => ({
  borderlands: new Map(borderlands === null ? [] : [[defaultRealmId, borderlands]]),
  outposts: new Map(outposts),
  quests: new Map(quests),
  realms: new Map(),
});
const quest = (outpostId: string | null, missionId = "q1", realmId: RealmId = defaultRealmId): Subject => ({
  _tag: "Quest",
  missionId,
  outpostId,
  realmId,
});

describe("whether a connector is usable by a subject", () => {
  it("is usable by default once installed and connected, by every kind of subject", () => {
    expect(isUsableBy(standing(), quest(null))).toBe(true);
    expect(isUsableBy(standing(), quest("r1"))).toBe(true);
    expect(isUsableBy(standing(), { _tag: "Chronicler" })).toBe(true);
  });

  it("is not usable until installed and connected, nor while it is being removed", () => {
    expect(isUsableBy(standing({ isInstalled: false }), quest(null))).toBe(false);
    expect(isUsableBy(standing({ isConnected: false }), quest(null))).toBe(false);
    expect(isUsableBy(standing({ isRemoving: true }), quest(null))).toBe(false);
  });

  it("is unusable everywhere with the global switch off, whatever any choice says", () => {
    const everyChoice: Array<SwitchChoice | null> = [null, "On", "Off"];
    for (const borderlands of everyChoice)
      for (const outpost of everyChoice)
        for (const own of everyChoice) {
          const given = choices(
            borderlands,
            outpost === null ? [] : [["r1", outpost]],
            own === null ? [] : [["q1", own]],
          );
          for (const subject of [quest(null), quest("r1"), { _tag: "Chronicler" } as Subject])
            expect(isUsableBy(standing({ choices: given, isEnabled: false }), subject)).toBe(false);
        }
  });

  it("takes a quest's own choice over its outpost's and the Borderlands'", () => {
    expect(isUsableBy(standing({ choices: choices(null, [["r1", "Off"]], [["q1", "On"]]) }), quest("r1"))).toBe(true);
    expect(isUsableBy(standing({ choices: choices(null, [["r1", "On"]], [["q1", "Off"]]) }), quest("r1"))).toBe(false);
    expect(isUsableBy(standing({ choices: choices("Off", [], [["q1", "On"]]) }), quest(null))).toBe(true);
  });

  it("takes a quest's outpost's choice when the quest has none, and the global switch when the outpost has none", () => {
    expect(isUsableBy(standing({ choices: choices(null, [["r1", "Off"]]) }), quest("r1"))).toBe(false);
    expect(isUsableBy(standing({ choices: choices(null, [["r1", "Off"]]) }), quest("r2"))).toBe(true);
    expect(isUsableBy(standing({ choices: choices(null, [["r1", "On"]]) }), quest("r1"))).toBe(true);
  });

  it("uses the Borderlands' choice only for a quest in no outpost: a quest in an outpost that inherits is on", () => {
    // The counterexample to reading placement as a chain: global on, Borderlands Off, an outpost that inherits.
    const borderlandsOff = standing({ choices: choices("Off") });
    expect(isUsableBy(borderlandsOff, quest("r1"))).toBe(true);
    expect(isUsableBy(borderlandsOff, quest(null))).toBe(false);
  });

  it("keeps one Realm's Borderlands' choice from reaching a quest of another Realm", () => {
    const elsewhere = RealmId.make("elsewhere");
    const given = standing({ choices: { ...choices("Off"), realms: new Map([[elsewhere, "On"]]) } });
    expect(isUsableBy(given, quest(null, "q1", elsewhere))).toBe(true);
    expect(isUsableBy(given, quest(null))).toBe(false);
  });

  it("takes a Realm's Off for a quest whose outpost and Borderlands chose nothing, and an outpost's On over it", () => {
    const given = standing({
      choices: { ...choices(null, [["r2", "On"]]), realms: new Map([[defaultRealmId, "Off"]]) },
    });
    expect(isUsableBy(given, quest("r1"))).toBe(false);
    expect(isUsableBy(given, quest(null))).toBe(false);
    expect(isUsableBy(given, quest("r2"))).toBe(true);
  });

  it("lets Chronicler follow the global switch alone, whatever the Borderlands, an outpost or a quest chose", () => {
    const everything = standing({ choices: choices("Off", [["r1", "Off"]], [["q1", "Off"]]) });
    expect(isUsableBy(everything, { _tag: "Chronicler" })).toBe(true);
  });

  it("follows a quest's placement as it is read, so a moved quest keeps its own choice and takes its new placement's", () => {
    const given = standing({ choices: choices(null, [["r1", "Off"]], [["q1", "On"]]) });
    expect(isUsableBy(given, quest("r1", "q1"))).toBe(true);
    const inherited = standing({ choices: choices(null, [["r1", "Off"]]) });
    expect(isUsableBy(inherited, quest("r1", "q2"))).toBe(false);
    expect(isUsableBy(inherited, quest("r2", "q2"))).toBe(true);
  });
});

describe("whether a thread is offered a tool", () => {
  const tools = { chosenApps: null, offTools: new Set<string>() };

  it("offers a tool of a usable connector unless the tool is switched off", () => {
    expect(isToolOffered(standing(), tools, { app: null, name: "list" }, quest(null))).toBe(true);
    expect(
      isToolOffered(standing(), { ...tools, offTools: new Set(["list"]) }, { app: null, name: "list" }, quest(null)),
    ).toBe(false);
    expect(
      isToolOffered(standing(), { ...tools, offTools: new Set(["list"]) }, { app: null, name: "other" }, quest(null)),
    ).toBe(true);
  });

  it("offers a tool of an unusable connector to nobody", () => {
    expect(isToolOffered(standing({ isEnabled: false }), tools, { app: null, name: "list" }, quest(null))).toBe(false);
  });

  it("offers an app's tool only when the app is chosen, and a tool of no known app never", () => {
    const apps = { chosenApps: new Set(["calendar"]), offTools: new Set<string>() };
    expect(isToolOffered(standing(), apps, { app: "calendar", name: "list" }, quest(null))).toBe(true);
    expect(isToolOffered(standing(), apps, { app: "mail", name: "read" }, quest(null))).toBe(false);
    expect(isToolOffered(standing(), apps, { app: null, name: "stray" }, quest(null))).toBe(false);
  });
});
