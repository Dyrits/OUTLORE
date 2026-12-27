import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { BriefingCard } from "../../src/quests/briefingCard";
import { mount, shows } from "../fixtures/mountedScreen";

// The briefing on a quest's page (CHG-1075).

const journal = { briefing: "Tests pass." } as Parameters<typeof BriefingCard>[0]["journal"];

describe("the briefing card", () => {
  it("says under the last briefing that it could not be read again", async () => {
    const page = await mount(createElement(BriefingCard, { error: "Not now.", journal, onOpen: () => {} }));
    expect(shows(page, "Tests pass.")).toBe(true);
    expect(shows(page, "Not now.")).toBe(true);
    expect(page.select((element) => element.getAttribute("role") === "alert")).toHaveLength(1);
  });
});
