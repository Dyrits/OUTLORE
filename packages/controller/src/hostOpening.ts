import {
  type DirectSettings,
  encodeClientHello,
  type HostReply,
  makePathLink,
  openInitiator,
  parseHostReply,
  roomPrologue,
  type SecureChannel,
} from "@outlore/channel";
import { connectClient, watchKeepAliveMillis } from "@outlore/relay/browser";
import { Deferred, Effect, Schema } from "effect";
import type { HostLinkRecord } from "./hostStore.ts";
import { type ControllerKind, LinkFailure, linkTexts, relayRefusalOf } from "./linkFailure.ts";

// Opening the end-to-end encrypted channel to a host and reading its answer to the controller's hello, for pairing and
// resuming alike (device-pairing).

/** What the controller running this link is, and what it accepts. */
export type LinkSettings = {
  /** Whether a pairing code may name a relay on this computer: only a test or a development run, or a local page. */
  readonly shouldAllowLocalRelay: boolean;
  /**
   * How this controller makes direct channels to a host that runs its release (device-pairing, Direct path); without
   * it, or where the platform has no WebRTC, a link stays on the relay.
   */
  readonly direct?: DirectSettings;
  readonly kind: ControllerKind;
  /** The release this controller runs; the host must run the same one (0019, Versions). */
  readonly release: string;
};

/** How long pairing or opening a link may take in all. */
const linkMillis = 20_000;

type FirstText = { readonly text: string } | "closed" | "timedOut";

/**
 * Reads a channel's first text, then keeps whatever comes next until `listen` is called: the host sends its first
 * announcement right behind its answer, and a listener added later must still see it.
 */
const tapChannel = (channel: SecureChannel) => {
  let isFirstRead = false;
  let forward: ((text: string) => void) | null = null;
  const later: string[] = [];
  const first = Deferred.makeUnsafe<FirstText>();
  const settleFirst = (outcome: FirstText) => Deferred.doneUnsafe(first, Effect.succeed(outcome));
  channel.onText((text) => {
    if (!isFirstRead) {
      isFirstRead = true;
      settleFirst({ text });
    } else if (forward === null) later.push(text);
    else forward(text);
  });
  channel.onClose(() => settleFirst("closed"));
  return {
    first: Deferred.await(first).pipe(
      Effect.timeoutOrElse({ duration: linkMillis, orElse: () => Effect.succeed("timedOut" as const) }),
    ),
    listen: (listener: (text: string) => void) => {
      forward = listener;
      for (const text of later.splice(0)) listener(text);
    },
  };
};

/** The first message a controller sends a host. */
export type Hello = Parameters<typeof encodeClientHello>[0];

/** A host closed the channel on a watch hello without answering, as one of an earlier release does on a field it cannot read. */
export class WatchHelloUnread extends Schema.TaggedError<WatchHelloUnread>()("WatchHelloUnread", {}) {}

/**
 * Opens the secure channel to a host, saying who this controller is with `hello`, and reads its answer. The relay
 * connection and the channel close when the fiber is interrupted or anything below fails; once the answer is read, the
 * caller owns the channel. A watch link (a resume hello that says `isWatching`) pings the relay at its slower pace.
 */
export const openToHost = Effect.fnUntraced(function* (
  link: Omit<HostLinkRecord, "deviceId" | "deviceToken" | "hostName">,
  hello: Hello,
) {
  const isWatching = hello.t === "resume" && hello.isWatching === true;
  const connection = yield* connectClient({
    ...(isWatching ? { keepAliveMillis: watchKeepAliveMillis } : {}),
    relayOrigin: link.relayOrigin,
    room: link.room,
  }).pipe(Effect.mapError(() => new LinkFailure("couldNotOpen", linkTexts.unreachable)));
  const secure = yield* openInitiator(connection.carrier, link.hostPublicKey, roomPrologue(link.room), {
    handshakeTimeoutMs: linkMillis,
  }).pipe(
    Effect.mapError(() => new LinkFailure("couldNotOpen", relayRefusalOf(connection.closeCode()))),
    Effect.onError(() => Effect.sync(() => connection.carrier.close())),
  );
  // The link carries the hello and the answer unframed, as every host reads them; frames start only once both agree.
  const channel = yield* makePathLink(secure);
  return yield* Effect.gen(function* () {
    const tap = tapChannel(channel);
    channel.sendText(encodeClientHello(hello));
    const first = yield* tap.first;
    const reply = typeof first === "string" ? null : parseHostReply(first.text);
    if (reply === null || !reply.ok) {
      if (first === "closed" && isWatching) return yield* new WatchHelloUnread();
      const isUnread = first === "closed" && hello.t === "pair";
      return yield* new LinkFailure("couldNotOpen", isUnread ? linkTexts.unreadablePairing : linkTexts.timedOut);
    }
    return { channel, listen: tap.listen, probe: connection.probe, reply: reply.value satisfies HostReply };
  }).pipe(Effect.onError(() => Effect.sync(() => channel.close())));
});

/** Opens a link whose hello does not watch, so the host cannot have closed on a watch hello it could not read. */
export const openUnwatched = (link: Omit<HostLinkRecord, "deviceId" | "deviceToken" | "hostName">, hello: Hello) =>
  openToHost(link, hello).pipe(Effect.catchTag("WatchHelloUnread", (unread) => Effect.die(unread)));
