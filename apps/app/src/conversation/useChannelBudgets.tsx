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
  // The window holds whether an editor covers the channel, so the phone's Back closes it and leaving drops it.
  const { isChroniclerBudgetOpen, onChroniclerBudget } = usePageNavigation();
  // The Guildmaster can have a budget of its own, set on its own screen like a quest's (budget-control).
  const [requested, setRequested] = useState<RequestBudget | null>(null);
  const open = (budget: RequestBudget | null) => {
    setRequested(budget);
    onChroniclerBudget(true);
  };
  const shown = requested ?? { missionId: chroniclerMissionId, title: "Budget · Channel assistant" };
  const screen: ReactNode = isChroniclerBudgetOpen ? (
    <BudgetScreen
      client={client}
      missionId={shown.missionId}
      onBack={() => onChroniclerBudget(false)}
      title={shown.title}
    />
  ) : null;
  return { raiseOwn: () => open(null), raiseRequest: open, screen };
}
