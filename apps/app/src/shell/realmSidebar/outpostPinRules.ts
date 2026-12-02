import type { Request, WorkspaceId } from "@outlore/contracts";
import type { ServiceClient } from "../../foundation/client";
import type { PinPanes } from "./pinRow";

/** The request that pins an Outpost to the Pinned section, or unpins it. */
export const pinOutpostRequestOf = (
  outpostId: WorkspaceId,
  isPinned: boolean,
): Extract<Request, { _tag: "PinOutpost" }> => ({ _tag: "PinOutpost", isPinned, outpostId });

/** The accessible label of an Outpost's pin button: the action it offers and the Outpost it acts on. */
export const outpostPinLabelOf = (name: string, isPinned: boolean): string =>
  isPinned ? `Unpin ${name}` : `Pin ${name}`;

/** What a Pin reads to map its panes: the Arrangements this device keeps under the active Realm's host. */
export const pinPanesOf = (client: ServiceClient, hostId: string): PinPanes => ({ client, hostKey: hostId });
