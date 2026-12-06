import { act, createElement } from "react";
import { describe, expect, it } from "vitest";
import { type SidebarOverlay, useSidebarOverlay } from "../../src/shell/useSidebarOverlay";
import { createStandInRoot } from "../fixtures/standInRoot";

// The sidebar hotkey below 1400 px opens and closes the floating sidebar by hand (review fix B).

function OverlayProbe({ seen }: { seen: { overlay: SidebarOverlay | null } }) {
  seen.overlay = useSidebarOverlay({ isEnabled: true, panelWidth: 288, side: "left", windowWidth: 1200 });
  return null;
}

describe("the floating sidebar's toggle", () => {
  it("opens a shut sidebar and closes an open one, with no pointer", () => {
    const seen: { overlay: SidebarOverlay | null } = { overlay: null };
    const root = createStandInRoot();
    root.render(createElement(OverlayProbe, { seen }));
    expect(seen.overlay?.isOpen).toBe(false);
    act(() => seen.overlay?.toggle());
    expect(seen.overlay?.isOpen).toBe(true);
    act(() => seen.overlay?.toggle());
    expect(seen.overlay?.isOpen).toBe(false);
    root.unmount();
  });
});
