import type { Dispatch, ReactNode } from "react";
import type { RightPanel } from "../foundation/useRightPanel";
import type { Location, NavigationEvent } from "./location";
import type { SidebarProps } from "./sidebar";
import type { DetailsToggle } from "./topBar";

/** What App hands the window's Shell: the sidebar's props, with Quick open left to the Shell itself, plus the frame's state. */
export type ShellProps = Omit<
  SidebarProps,
  "hasLeftDivider" | "isDocked" | "onOpenQuickOpen" | "openPage" | "width"
> & {
  readonly children: ReactNode;
  readonly location: Location;
  readonly dispatch: Dispatch<NavigationEvent>;
  readonly details: DetailsToggle | null;
  /** Opens the Chronicle on narrow windows and phones (wide windows use Inbox + Archive History). */
  readonly onOpenChronicle: () => void;
  readonly rightPanel: RightPanel;
};

/** Quick open's window over the panes, which the Shell owns so crossing the width breakpoint keeps it open. */
export type QuickOpenWindowState = {
  /** Whether Quick open's window shows over the panes. */
  readonly isVisible: boolean;
  /** Puts Quick open's window away. */
  readonly onClose: () => void;
  /** Shows Quick open's window. */
  readonly onOpen: () => void;
};
