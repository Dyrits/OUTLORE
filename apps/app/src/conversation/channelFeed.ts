import type { ChannelRequestItem, MissionId } from "@outlore/contracts";
import type { Entry } from "./entries";

// Pure merge of channel conversation entries and ReadChannelRequests items by time (Task 33, ADR 0033).

/** One row in a channel feed: either a normal conversation entry or a quest/errand request card. */
export type ChannelFeedItem =
  | { readonly _tag: "Entry"; readonly entry: Entry; readonly key: string }
  | { readonly _tag: "ChannelRequest"; readonly item: ChannelRequestItem; readonly key: string };

/** Stable key for a channel request item, used for list rendering and live-region tracking. */
export const channelRequestKeyOf = (item: ChannelRequestItem): string => {
  if (item._tag === "Question") return `channel-request:question:${item.question.id}`;
  if (item._tag === "Suggestion") return `channel-request:suggestion:${item.suggestion.id}`;
  if (item._tag === "BudgetStop") return `channel-request:budget:${item.budgetStop.id}`;
  if (item._tag === "ChatterHold") return `channel-request:chatter:${item.chatter.id}`;
  return `channel-request:failure:${item.threadId}`;
};

/** Whether a channel request item is currently open and waiting for the owner. */
export const isOpenChannelRequest = (item: ChannelRequestItem): boolean => {
  if (item._tag === "Question") return item.question.outcome === null;
  if (item._tag === "Suggestion") return item.suggestion.outcome === null;
  return true;
};

/** Label for the jump button at the foot of the channel when open requests sit out of view. */
export const waitingButtonLabelOf = (count: number): string => `${count} waiting`;

/** Header text above a channel request card naming its quest (and errand when present). */
export const requestOriginLabelOf = (item: Pick<ChannelRequestItem, "errandTitle" | "questTitle">): string =>
  item.errandTitle === null ? item.questTitle : `${item.questTitle} · ${item.errandTitle}`;

/** The budget editor a request card's Raise budget opens: the quest's, or the global one (budget-control). */
export type RequestBudget = { readonly missionId: MissionId | null; readonly title: string };

/** Which budget editor a budget request raises, as the quest's own card chooses it. */
export const requestBudgetOf = ({
  budgetStop,
  missionId,
  questTitle,
}: Extract<ChannelRequestItem, { _tag: "BudgetStop" }>): RequestBudget =>
  budgetStop.scope === "Global"
    ? { missionId: null, title: "Global budget" }
    : { missionId, title: `Budget · ${questTitle}` };

/** Merges conversation entries and channel request records by timestamp, keeping LiveFooter at the end. */
export const mergeChannelFeed = (
  entries: ReadonlyArray<Entry>,
  requests: ReadonlyArray<ChannelRequestItem>,
): ReadonlyArray<ChannelFeedItem> => {
  if (requests.length === 0) {
    return entries.map((entry) => ({ _tag: "Entry", entry, key: entry.key }));
  }
  const regularEntries = entries.filter((entry) => entry._tag !== "LiveFooter");
  const liveFooters = entries.filter((entry) => entry._tag === "LiveFooter");
  const stamped = [
    ...regularEntries.map((entry, order) => ({
      at: entry.at,
      feedItem: { _tag: "Entry" as const, entry, key: entry.key },
      kindOrder: 0,
      order,
    })),
    ...requests.map((item, order) => ({
      at: item.at,
      feedItem: { _tag: "ChannelRequest" as const, item, key: channelRequestKeyOf(item) },
      kindOrder: 1,
      order,
    })),
  ].sort((current, next) => current.at - next.at || current.kindOrder - next.kindOrder || current.order - next.order);

  return [
    ...stamped.map((entry) => entry.feedItem),
    ...liveFooters.map((entry) => ({ _tag: "Entry" as const, entry, key: entry.key })),
  ];
};

/** Returns open channel requests whose card is not currently in the visible viewport set. */
export const outOfViewOpenRequestsOf = (
  openRequests: ReadonlyArray<ChannelRequestItem>,
  viewableKeys: ReadonlySet<string>,
): ReadonlyArray<ChannelRequestItem> => openRequests.filter((item) => !viewableKeys.has(channelRequestKeyOf(item)));

/** Returns a screen-reader announcement for newly arrived open requests, or null when none are new. */
export const newestRequestAnnouncementOf = (
  seenKeys: ReadonlySet<string>,
  items: ReadonlyArray<ChannelRequestItem>,
): string | null => {
  const arrived = items.filter((item) => isOpenChannelRequest(item) && !seenKeys.has(channelRequestKeyOf(item)));
  const newest = arrived.at(-1);
  if (newest === undefined) return null;
  return `New request from ${requestOriginLabelOf(newest)}`;
};
