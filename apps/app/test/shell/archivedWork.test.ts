import { RealmId } from "@outlore/contracts";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { ArchiveScreen } from "../../src/shell/archivePage";
import { choose } from "../fixtures/channelListHost";
import { makeRealm } from "../fixtures/fakeRealmHost";
import { connectHeldHost } from "../fixtures/heldHost";
import { missionSummaryOf } from "../fixtures/missionSummary";
import { buttonOf, fieldOf, mount, shows } from "../fixtures/mountedScreen";
import { press, typeInto } from "../fixtures/standInPage";

// The Archive's rows: what each archived quest and Realm offers (CHG-1082).

const archived = async (onOpen: (id: string) => void = () => {}) => {
  const host = await connectHeldHost({
    reads: {
      ListArchivedOutposts: [],
      ListArchivedRealms: [makeRealm({ archivedAt: 1_000, id: "side", name: "Side projects" })],
      ListMissions: {
        missions: [missionSummaryOf("hosting", null, { state: "Archived", title: "Postgres hosting" })],
        workspaces: [],
      },
    },
  });
  const page = await mount(
    createElement(ArchiveScreen, {
      client: host.client,
      memory: { current: { search: "", tab: "Archived" } },
      onOpen,
    }),
  );
  return { host, page };
};

const titled = (page: Awaited<ReturnType<typeof archived>>["page"], text: string) =>
  page.select((element) => element.textContent === text).length > 0;

describe("the Archive's rows", () => {
  it("shows an archived quest where it was, opens it, and reopens it", async () => {
    const opened: string[] = [];
    const { host, page } = await archived((id) => opened.push(id));
    expect(titled(page, "Borderlands · 0 tokens")).toBe(true);
    const [row] = page.select(
      (element) => element.getAttribute("role") === "button" && element.textContent.includes("Postgres hosting"),
    );
    if (row === undefined) throw new Error("No quest row.");
    press(row);
    expect(opened).toEqual(["hosting"]);
    press(buttonOf(page, "Reopen"));
    expect(host.sent()).toEqual(["ReopenMission"]);
  });

  it("erases an archived Realm only after the second step", async () => {
    const { host, page } = await archived();
    choose(buttonOf(page, "More actions for Side projects"), "Erase for good…");
    expect(host.sent()).toEqual([]);
    press(buttonOf(page, "Erase for good"));
    expect(host.requests()).toEqual([{ _tag: "EraseRealm", archivedAt: 1_000, realmId: RealmId.make("side") }]);
  });

  it("restores an archived Realm under a new name", async () => {
    const { host, page } = await archived();
    expect(shows(page, "Restore under this name")).toBe(false);
    choose(buttonOf(page, "More actions for Side projects"), "Restore under a new name…");
    typeInto(fieldOf(page, "New name for Side projects"), "Side");
    press(buttonOf(page, "Restore under this name"));
    expect(host.requests()).toEqual([{ _tag: "RestoreRealm", name: "Side", realmId: RealmId.make("side") }]);
  });
});
