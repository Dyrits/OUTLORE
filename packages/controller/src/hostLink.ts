import {
  type DirectSettings,
  encodeBase64Url,
  type PathLink,
  pairingSecretBytes,
  refusalText,
  runDeviceUpgrade,
} from "@outlore/channel";
import { Clock, Effect, type Fiber } from "effect";
import { type LinkSettings, openToHost, openUnwatched } from "./hostOpening.ts";
import type { HostLinkRecord, PairedHostStore } from "./hostStore.ts";
import { controllerWords, LinkFailure, linkFailureOf, linkTexts, releaseProblemOf } from "./linkFailure.ts";

// A controller's link to a host (device-pairing): it pairs with a code, resumes with its token, and holds the end-to-end
// encrypted channel. The desktop app runs it in its service (`service/src/remote/controller.ts`) and the web app in
// the browser (browser access, 0019); only the store of pairings differs. Nothing here needs Node.

/** An open link to a host, its answer read; what the host sends next waits until `listen` is called. */
export interface HostLink {
  /** The secure channel to the host: over the relay, and over a direct channel when one is up. */
  readonly channel: PathLink;
  readonly hostName: string;
  listen(listener: (text: string) => void): void;
  /** Checks whether the underlying relay connection is still alive right now. */
  probe(): void;
  /** The release the host runs, as it said when the link resumed. */
  readonly release: string;
}

/** Whether a relay address is on this computer: only a test, a development run or a page served locally names one. */
export { isLocalOrigin } from "@outlore/channel";

/** Starts the device's tries for a direct channel, which end with the link. */
const startUpgrade = (
  channel: PathLink,
  stored: Pick<HostLinkRecord, "hostPublicKey" | "room">,
  direct: DirectSettings,
) =>
  Effect.gen(function* () {
    channel.enableFrames();
    const tries: Fiber.Fiber<void> = yield* Effect.forkDetach(
      runDeviceUpgrade(channel, { hostPublicKey: stored.hostPublicKey, room: stored.room, settings: direct }),
    );
    channel.onClose(() => tries.interruptUnsafe());
  });

/** What else a resumed link may be asked to be. */
export type ResumeOptions = {
  /**
   * Keep the link when the host runs another release than this controller. Only the link that updates the host uses
   * it (app-updates, Updating a host from a paired device): it sends the two requests about updating and nothing else.
   */
  readonly shouldAcceptOtherRelease?: boolean;
  /**
   * Open a watch link (realm-workspaces, Batch 5, ADR 0034): it asks the host only how much its Realms need the owner,
   * so it stays on the relay with no direct channel and pings it every 120 s instead of every 25 s.
   */
  readonly isWatching?: boolean;
};

// A 16-byte all-zero secret is syntactically valid for `pair` but matches no issued pairing code, so the host checks
// its release first and refuses a same-release probe with `code-invalid` without admitting a device or opening a screen.
const releaseProbeSecret = encodeBase64Url(new Uint8Array(pairingSecretBytes));

/**
 * Why a watch link could not open on a host that closed on its hello: a host of an earlier release cannot read
 * `isWatching`, so a `pair` release probe checks the host's release without ever admitting a full screen. An earlier
 * release answers `other-release` and ends the link as another release; a same-release host refuses the probe secret
 * with `code-invalid`, so the link ends as a transient failure and retries later.
 */
const watchUnreadFailure = (stored: HostLinkRecord, settings: LinkSettings) =>
  Effect.gen(function* () {
    const { channel, reply } = yield* openUnwatched(stored, {
      deviceKind: settings.kind,
      deviceName: "release-probe",
      release: settings.release,
      secret: releaseProbeSecret,
      t: "pair",
    });
    channel.close();
    if (reply.t === "refused" && reply.reason === "other-release") {
      const mismatch = releaseProblemOf(reply.release, settings.release, settings.kind);
      return yield* new LinkFailure("otherRelease", mismatch ?? refusalText["other-release"]);
    }
    if (reply.t === "refused" && reply.reason === "disabled") {
      return yield* new LinkFailure("refused", refusalText.disabled);
    }
    return yield* new LinkFailure("couldNotOpen", linkTexts.timedOut);
  });

/** Opens a link to a kept host: the secure channel, resumed, or the reason it could not be. */
export const resumeHost = Effect.fnUntraced(function* (
  store: PairedHostStore,
  hostId: string,
  settings: LinkSettings,
  options: ResumeOptions = {},
) {
  const stored = yield* Effect.tryPromise({ catch: linkFailureOf, try: () => store.link(hostId) });
  if (stored === null) {
    return yield* new LinkFailure("noSuchHost", `This ${controllerWords[settings.kind].self} has no such host.`);
  }
  const isWatching = options.isWatching === true;
  const { channel, listen, probe, reply } = yield* openToHost(stored, {
    deviceId: stored.deviceId,
    t: "resume",
    token: stored.deviceToken,
    ...(isWatching ? { isWatching } : {}),
  }).pipe(Effect.catchTag("WatchHelloUnread", () => watchUnreadFailure(stored, settings)));
  // From here the channel closes unless the link is handed over: on a refusal, another release, a failed store, or
  // an interruption (the owning fiber was canceled).
  return yield* Effect.gen(function* () {
    if (reply.t !== "resumed") {
      if (reply.t === "refused") return yield* new LinkFailure("refused", refusalText[reply.reason]);
      return yield* new LinkFailure("couldNotOpen", linkTexts.timedOut);
    }
    const mismatch = releaseProblemOf(reply.release, settings.release, settings.kind);
    if (mismatch !== null && options.shouldAcceptOtherRelease !== true) {
      return yield* new LinkFailure("otherRelease", mismatch);
    }
    // Only a host of this very release is known to speak frames and to make direct channels; a watch link wants none.
    if (mismatch === null && settings.direct !== undefined && !isWatching) {
      yield* startUpgrade(channel, stored, settings.direct);
    }
    // Noting the answer may take a while (the service writes it to its database); `listen` keeps what arrives meanwhile.
    const now = yield* Clock.currentTimeMillis;
    yield* Effect.tryPromise({ catch: linkFailureOf, try: () => store.touch(hostId, reply.hostName, now) });
    return { channel, hostName: reply.hostName, listen, probe, release: reply.release ?? "" } satisfies HostLink;
  }).pipe(Effect.onError(() => Effect.sync(() => channel.close())));
});
