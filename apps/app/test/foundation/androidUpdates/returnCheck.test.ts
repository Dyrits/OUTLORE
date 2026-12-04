import { returnCheckMilliseconds } from "@outlore/contracts";
import { describe, expect, it } from "vitest";
import { harness } from "../../fixtures/androidUpdates";

const afterOneLook = async () => {
  const fakes = harness({ listings: [] });
  await fakes.controller.check();
  return fakes;
};

describe("returning to the phone's app", () => {
  it("looks again half an hour after the last look", async () => {
    const fakes = await afterOneLook();
    fakes.world.now += returnCheckMilliseconds;
    fakes.controller.checkIfDue();
    // The return itself asks: nothing else here starts a look.
    expect(fakes.requests).toHaveLength(2);
  });

  it("asks nothing sooner than that", async () => {
    const fakes = await afterOneLook();
    fakes.world.now += returnCheckMilliseconds - 1;
    fakes.controller.checkIfDue();
    expect(fakes.requests).toHaveLength(1);
  });
});
