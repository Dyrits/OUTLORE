import type { ReadInbox } from "@outlore/contracts";
import { readInbox } from "./attentionItems.ts";

/** Inbox request handlers wired into the service handler table. */
export const inboxHandlers = () => ({
  ReadInbox: (given: typeof ReadInbox.Type) => readInbox(given.realmId),
});
