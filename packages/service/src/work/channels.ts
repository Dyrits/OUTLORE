import { defaultRealmId } from "@outlore/contracts";

const borderlandsPrefix = "borderlands:";

/** The Chronicler channel key for one Realm's Borderlands conversation (ADR 0032). */
export const borderlandsChannelOf = (realmId: string): string => `${borderlandsPrefix}${realmId}`;

/** The Realm id encoded in a Borderlands channel key, or null for any other channel. */
export const borderlandsRealmIdOf = (channel: string | null): string | null =>
  channel?.startsWith(borderlandsPrefix) ? channel.slice(borderlandsPrefix.length) : null;

/** Whether a Chronicler channel key names a Realm's Borderlands conversation. */
export const isBorderlandsChannel = (channel: string | null): channel is string =>
  borderlandsRealmIdOf(channel) !== null;

/**
 * The stored `missions.chronicler_channel` key for a Chronicler request: null for the global Chronicler (`channelId`
 * omitted), an Outpost id for an Outpost channel, or `borderlands:<realmId>` for a Realm's Borderlands (`channelId`
 * null, defaulting to the default Realm when `realmId` is omitted or null).
 */
export const channelKeyOf = (channelId?: string | null, realmId?: string | null): string | null =>
  channelId === undefined ? null : (channelId ?? borderlandsChannelOf(realmId ?? defaultRealmId));
