import { MissionId } from "@outlore/contracts";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { initialLocation, navigate } from "../../src/shell/location";
import { NarrowShell } from "../../src/shell/narrowShell";
import { connectHeldHost } from "../fixtures/heldHost";
import { mount } from "../fixtures/mountedScreen";

// The phone's frame: which bars stand around a quest, and over its Details (CHG-1070).

const quest = navigate(initialLocation(null), { id: MissionId.make("quest"), type: "quest" });

const frameOf = async (showsDetails: boolean) => {
  const host = await connectHeldHost();
  const props = {
    children: null,
    client: host.client,
    details: null,
    dispatch: () => {},
    location: quest,
    panelColumn: null,
    showsDetails,
  };
  return mount(createElement(NarrowShell, props));
};

const labelled = (page: Awaited<ReturnType<typeof frameOf>>, label: string) =>
  page.select((element) => element.getAttribute("aria-label") === label);

describe("the phone's frame around a quest", () => {
  it("has a top bar with Back over the conversation, and leaves it to Details' own header", async () => {
    expect(labelled(await frameOf(false), "Back")).toHaveLength(1);
    expect(labelled(await frameOf(true), "Back")).toHaveLength(0);
  });
});
