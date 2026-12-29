import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { PermissionsScreen } from "../../src/editors/permissions";
import { connectHeldHost } from "../fixtures/heldHost";
import { mount, shows } from "../fixtures/mountedScreen";

describe("Permissions' way back", () => {
  it("names the Workshop, or the place it was opened from", async () => {
    const { client } = await connectHeldHost();
    const fromWorkshop = await mount(createElement(PermissionsScreen, { client, onBack: () => {} }));
    expect(shows(fromWorkshop, "← Workshop")).toBe(true);
    fromWorkshop.unmount();
    const onBack = () => {};
    const fromPage = await mount(createElement(PermissionsScreen, { backLabel: "Companions", client, onBack }));
    expect(shows(fromPage, "← Companions")).toBe(true);
  });
});
