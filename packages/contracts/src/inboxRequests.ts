import { Schema } from "effect";
import { RealmId } from "./ids.ts";
import { InboxView } from "./inbox.ts";

/** Reads what needs the owner across one Realm's quests, errands, Rituals, and channels. */
export const ReadInbox = Schema.TaggedStruct("ReadInbox", {
  realmId: RealmId,
});

/** Every Inbox request, spread into the main Request union. */
export const inboxRequests = [ReadInbox] as const;

/** Result schemas for every Inbox request, spread into Results. */
export const inboxResults = {
  ReadInbox: InboxView,
} as const;
