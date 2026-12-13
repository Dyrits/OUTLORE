import { MissionId } from "@outlore/contracts";
import { describe, expect, it } from "vitest";
import { errandsKeptOf, restoredErrandOf } from "../../src/shell/errandMemory";
import { defaultOutpostView } from "../../src/shell/outpostViews";

const calm = MissionId.make("calm");

describe("the errand each quest is left on", () => {
  it("keeps an errand for its quest and leaves the others", () => {
    expect(errandsKeptOf({ busy: "errand-two" }, "calm", "errand-one")).toEqual({
      busy: "errand-two",
      calm: "errand-one",
    });
  });

  it("forgets only the quest's own errand when its owner goes back to the quest", () => {
    expect(errandsKeptOf({ busy: "errand-two", calm: "errand-one" }, "calm", null)).toEqual({ busy: "errand-two" });
  });

  it("restores none for a quest that was left on its own conversation", () => {
    expect(restoredErrandOf(defaultOutpostView, calm, [{ id: "errand-one" }])).toBeNull();
  });
});
