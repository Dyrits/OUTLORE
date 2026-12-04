import { useState } from "react";
import { Pressable, Text } from "react-native";
import { messageOf } from "../foundation/client";
import { fontSizes, fonts, makeThemedStyles, radii } from "../foundation/theme";
import { canCheckNow } from "../foundation/updateText";
import { useAppUpdates } from "../foundation/useAppUpdates";
import { type Dismissals, updateNoticeOf } from "./noticeRules";
import { UpdateFailureModal } from "./updateFailureModal";
import { UpdateModal } from "./updateModal";

/**
 * A quiet notice in the top bar once a newer release has downloaded, or on the phone's mobile data once one is found:
 * pressing it opens the question that installs (or downloads) it. Later closes the question and hides the notice until
 * the next release; the Workshop's Updates section keeps the way to install. On the phone a failed check or download
 * shows there too, and opens its reason (noticeRules.ts).
 */
export function UpdateNotice({ hasReleaseMismatch = false }: { hasReleaseMismatch?: boolean }) {
  const local = useLocalStyles();
  const updates = useAppUpdates();
  // What is being asked about: a notice that changes under an open question closes it rather than asking another.
  const [asking, setAsking] = useState<string | null>(null);
  const [dismissed, setDismissed] = useState<Dismissals>({ failure: null, version: null });
  const [error, setError] = useState<string | null>(null);
  const state = updates?.state ?? null;
  if (updates === null || state === null) return null;
  const { status } = state;
  if (hasReleaseMismatch && updates.bridge.platform === "android" && status._tag === "Failed") {
    const pageUrl = status.pageUrl;
    return (
      <>
        <Text style={local.error}>{error ?? status.message}</Text>
        {pageUrl !== null && (
          <Pressable
            accessibilityRole="button"
            onPress={() => void updates.bridge.openReleasePage(pageUrl).catch((reason) => setError(messageOf(reason)))}
            style={local.notice}
          >
            <Text style={local.text}>Open the release page</Text>
          </Pressable>
        )}
      </>
    );
  }
  const { failure, offer } = updateNoticeOf({
    dismissed,
    hasReleaseMismatch,
    platform: updates.bridge.platform,
    state,
  });
  if (failure !== null)
    return (
      <>
        <Pressable
          accessibilityLabel={`The update failed: ${failure.message}`}
          accessibilityRole="button"
          onPress={() => setAsking(failure.key)}
          style={({ pressed }) => [local.notice, local.failure, pressed && local.pressed]}
        >
          <Text style={[local.text, local.failureText]}>Update failed</Text>
        </Pressable>
        {asking === failure.key && (
          <UpdateFailureModal
            bridge={updates.bridge}
            canRetry={canCheckNow(state)}
            failure={failure}
            onClose={() => {
              setAsking(null);
              setDismissed((current) => ({ ...current, failure: failure.key }));
            }}
          />
        )}
      </>
    );
  if (offer === null) return null;
  const { failureKey, update } = offer;
  const isFlagged = failureKey !== null;
  const label = hasReleaseMismatch ? "Update this app" : update._tag === "Ready" ? "Update ready" : "Update available";
  return (
    <>
      <Pressable
        accessibilityLabel={`Outlore ${update.version} is ${update._tag === "Ready" ? "ready to install" : "available"}${isFlagged ? "; the last look for a newer release failed" : ""}`}
        accessibilityRole="button"
        onPress={() => setAsking(update.version)}
        style={({ pressed }) => [local.notice, pressed && local.pressed]}
      >
        <Text style={local.text}>
          {label}
          {/* The phone's top bar is narrow: the version is in the question the notice opens. */}
          {updates.bridge.platform === "android" ? "" : ` · ${update.version}`}
          {isFlagged ? " (!)" : ""}
        </Text>
      </Pressable>
      {asking === update.version && (
        <UpdateModal
          bridge={updates.bridge}
          onClose={() => {
            setAsking(null);
            setDismissed((current) => ({ failure: failureKey ?? current.failure, version: update.version }));
          }}
          update={update}
        />
      )}
    </>
  );
}

const useLocalStyles = makeThemedStyles((colors) => ({
  error: { color: colors.dangerText, fontFamily: fonts.sans, fontSize: fontSizes.sm },
  failure: { borderColor: colors.dangerText, borderWidth: 1 },
  failureText: { color: colors.dangerText },
  notice: {
    backgroundColor: colors.accentSoft,
    borderRadius: radii.pill,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  pressed: { opacity: 0.7 },
  text: { color: colors.accentText, fontFamily: fonts.sans, fontSize: fontSizes.sm, fontWeight: "600" },
}));
