import { encodeBase64Url, isLocalOrigin, maxDeviceNameLength, readPairingInput, refusalText } from "@outlore/channel";
import { Clock, Effect } from "effect";
import { type LinkSettings, openUnwatched } from "./hostOpening.ts";
import type { PairedHostStore } from "./hostStore.ts";
import { controllerWords, LinkFailure, linkFailureOf, linkTexts, releaseProblemOf } from "./linkFailure.ts";

/** Pairs with the host that made `code`, a raw pairing code or a pairing link; keeps the host and returns it for the host menu. */
export const pairWithCode = Effect.fnUntraced(function* (
  code: string,
  deviceName: string,
  store: PairedHostStore,
  settings: LinkSettings,
) {
  const decoded = readPairingInput(code);
  if (!decoded.ok) {
    return yield* new LinkFailure(
      "invalid",
      decoded.kind === "unsupported-version" ? linkTexts.newerCode : refusalText["code-invalid"],
    );
  }
  const pairing = decoded.value;
  // A pasted code must not point this controller at a relay on this computer, unless it runs from here itself.
  if (isLocalOrigin(pairing.relayOrigin) && !settings.shouldAllowLocalRelay) {
    return yield* new LinkFailure("invalid", linkTexts.localRelay);
  }
  const name = deviceName.trim();
  if (name === "" || name.length > maxDeviceNameLength) {
    return yield* new LinkFailure(
      "invalid",
      `Name this ${controllerWords[settings.kind].self} in 1 to ${maxDeviceNameLength} characters.`,
    );
  }
  const { channel, reply } = yield* openUnwatched(pairing, {
    deviceKind: settings.kind,
    deviceName: name,
    release: settings.release,
    secret: encodeBase64Url(pairing.secret),
    t: "pair",
  });
  // The host is told everything it needs; the channel closes once the answer is read.
  channel.close();
  if (reply.t === "refused" && reply.reason === "other-release") {
    // The host turned the pairing away before keeping the device or spending the code.
    const mismatch = releaseProblemOf(reply.release, settings.release, settings.kind);
    return yield* new LinkFailure("otherRelease", mismatch ?? refusalText["other-release"]);
  }
  if (reply.t === "refused") return yield* new LinkFailure("invalid", refusalText[reply.reason]);
  if (reply.t !== "paired") return yield* new LinkFailure("couldNotOpen", linkTexts.timedOut);
  // A host of another release turns a pairing away before it keeps anything; one that answered anyway (an earlier
  // release) has counted this device, and the owner can disconnect it there. Nothing is kept for a host this
  // controller cannot use.
  const mismatch = releaseProblemOf(reply.release, settings.release, settings.kind);
  if (mismatch !== null) return yield* new LinkFailure("otherRelease", mismatch);
  const now = yield* Clock.currentTimeMillis;
  return yield* Effect.tryPromise({
    catch: linkFailureOf,
    try: () =>
      store.save(
        {
          deviceId: reply.deviceId,
          deviceToken: reply.token,
          hostName: reply.hostName,
          hostPublicKey: pairing.hostPublicKey,
          relayOrigin: pairing.relayOrigin,
          room: pairing.room,
        },
        now,
      ),
  });
});
