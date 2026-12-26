import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { OutpostChooser } from "../../src/outposts/workspaces";
import { connectHeldHost } from "../fixtures/heldHost";
import { buttonOf, mount } from "../fixtures/mountedScreen";

describe("the outposts a quest can start in", () => {
  it("says which Outpost is chosen, and leaves the folder picker's button a plain button", async () => {
    const host = await connectHeldHost();
    const page = await mount(
      createElement(OutpostChooser, {
        client: host.client,
        onChange: () => {},
        outposts: [{ id: "workspace-1" as never, name: "app", path: "/code/app" }],
        value: "/code/app",
      }),
    );
    expect(buttonOf(page, "app").getAttribute("aria-pressed")).toBe("true");
    expect(buttonOf(page, "+Choose folder…").getAttribute("aria-pressed")).toBeNull();
  });
});
