import { MissionId } from "@outlore/contracts";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { MissionTitle } from "../../src/quests/missionActions";
import { connectHeldHost } from "../fixtures/heldHost";
import { missionSummaryOf } from "../fixtures/missionSummary";
import { buttonOf, mount, pressTwice, shows } from "../fixtures/mountedScreen";
import { press } from "../fixtures/standInPage";

describe("renaming a quest", () => {
  it("sends the new title once however fast Save is pressed, and shows a refusal", async () => {
    const host = await connectHeldHost();
    const mission = missionSummaryOf(MissionId.make("quest"), "outpost", { title: "Old name" });
    const page = await mount(createElement(MissionTitle, { client: host.client, mission }));
    press(buttonOf(page, "Rename the quest"));
    pressTwice(page, "Save");
    expect(host.sent()).toEqual(["RenameMission"]);
    await host.refuseAll();
    expect(shows(page, "Not now.")).toBe(true);
  });
});
