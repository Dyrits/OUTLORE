import type { SidebarSide } from "../foundation/sidebarPreferenceRules";
import { EdgeResizer } from "./edgeResizer";
import { minRailWidth } from "./railStorage";
import { railStore } from "./railStore";
import { Sidebar, type SidebarProps } from "./sidebar";
import { SidebarOverlay } from "./sidebarOverlay";
import type { SidebarOverlay as SidebarOverlayState } from "./useSidebarOverlay";

/** The resize strip beside a docked sidebar on either edge of the wide window. */
export function DockedSidebarResizer({
  gap,
  side,
  width,
  windowWidth,
}: {
  readonly gap: number;
  readonly side: "end" | "start";
  readonly width: number;
  readonly windowWidth: number;
}) {
  return (
    <EdgeResizer
      gap={gap}
      label="Resize the sidebar"
      leastWidth={minRailWidth}
      onChange={railStore.dragWidth}
      onRelease={railStore.keepWidth}
      side={side}
      width={width}
      windowWidth={windowWidth}
    />
  );
}

/** The floating sidebar overlay and its resize strip. */
export function FloatingSidebarOverlay({
  overlay,
  overlayProps,
  side,
  width,
  windowWidth,
}: {
  readonly overlay: SidebarOverlayState;
  readonly overlayProps: Omit<SidebarProps, "hasLeftDivider" | "isDocked" | "width">;
  readonly side: SidebarSide;
  readonly width: number;
  readonly windowWidth: number;
}) {
  return (
    <SidebarOverlay isOpen={overlay.isOpen} side={side} width={width}>
      <Sidebar {...overlayProps} width={width} />
      <EdgeResizer
        label="Resize the sidebar"
        leastWidth={minRailWidth}
        onChange={(next) => {
          overlay.setIsResizing(true);
          railStore.dragWidth(next);
        }}
        onRelease={(next) => {
          overlay.setIsResizing(false);
          railStore.keepWidth(next);
        }}
        side={side === "left" ? "end" : "start"}
        width={width}
        windowWidth={windowWidth}
      />
    </SidebarOverlay>
  );
}
