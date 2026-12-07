import type { ReadChannelRequests, ReadInbox } from "@outlore/contracts";
import { readInbox } from "./attentionItems.ts";
import { readChannelRequests } from "./channelRequests.ts";

/** Inbox and channel-request handlers wired into the service handler table. */
export const inboxHandlers = () => ({
  ReadChannelRequests: (given: typeof ReadChannelRequests.Type) => readChannelRequests(given.realmId, given.outpostId),
  ReadInbox: (given: typeof ReadInbox.Type) => readInbox(given.realmId),
});
