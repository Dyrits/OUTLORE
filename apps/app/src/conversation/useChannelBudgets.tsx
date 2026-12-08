import type { MissionId } from "@outlore/contracts";
import { type ReactNode, useState } from "react";
import { BudgetScreen } from "../editors/budgets";
import type { ServiceClient } from "../foundation/client";
import { usePageNavigation } from "../foundation/pageNavigation";
import type { RequestBudget } from "./channelFeed";

/**
 * The budget editor standing over a channel conversation: Chronicler's own, or the one a request card asked to raise,
 * so the owner comes back to the channel from it.
 */
export function useChannelBudgets(client: ServiceClient, chroniclerMissionId: MissionId) {
  // The Guildmaster can have a budget of its own, set on its own screen like a quest's (budget-control).
  const { isChroniclerBudgetOpen, onChroniclerBudget } = usePageNavigation();
  const [requested, setRequested] = useState<RequestBudget | null>(null);
  const own: RequestBudget | null = isChroniclerBudgetOpen
    ? { missionId: chroniclerMissionId, title: "Budget · Chronicler" }
    : null;
  const shown = requested ?? own;
  const close = () => (requested === null ? onChroniclerBudget(false) : setRequested(null));
  const screen: ReactNode =
    shown === null ? null : (
      <BudgetScreen client={client} missionId={shown.missionId} onBack={close} title={shown.title} />
    );
  return { raiseOwn: () => onChroniclerBudget(true), raiseRequest: setRequested, screen };
}
