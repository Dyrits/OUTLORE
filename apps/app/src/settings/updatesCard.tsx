import { useState } from "react";
import { Text, View } from "react-native";
import { messageOf } from "../foundation/client";
import { useStyles } from "../foundation/styles";
import { fontSizes, makeThemedStyles, outlineOf } from "../foundation/theme";
import { canCheckNow, lastCheckedTextOf, statusTextOf } from "../foundation/updateText";
import { useAppUpdates } from "../foundation/useAppUpdates";
import { Button } from "../ui/button";
import { ToggleRow } from "../ui/toggleRow";
import { UpdateModal } from "../updates";
import { SettingsCard } from "./settingsParts";

/**
 * The installed app's updates: the version, whether Outlore looks for new releases, what the last look found, and,
 * once one has downloaded, its notes and the button that installs it (app-updates). Only the desktop window of this
 * computer and the phone's own app can update; elsewhere the card says so. On the phone a release found on mobile data
 * waits for **Download anyway**.
 */
export function UpdatesCard() {
  const styles = useStyles();
  const local = useLocalStyles();
  const updates = useAppUpdates();
  const [error, setError] = useState<string | null>(null);
  // The release being asked about: when a newer one takes its place, the question closes.
  const [asking, setAsking] = useState<string | null>(null);
  if (updates === null)
    return (
      <SettingsCard icon="gear" title="Updates">
        <Text style={styles.muted}>
          Outlore updates itself in its desktop app, on the computer it runs on. Open the desktop app on this computer
          to see its updates.
        </Text>
      </SettingsCard>
    );
  const { state } = updates;
  if (state === null)
    return (
      <SettingsCard icon="gear" title="Updates">
        {updates.error !== null && <Text style={styles.error}>{updates.error}</Text>}
      </SettingsCard>
    );
  const { status } = state;
  const act = (request: Promise<unknown>) =>
    request.then(
      () => setError(null),
      (reason) => setError(messageOf(reason)),
    );
  return (
    <SettingsCard icon="gear" summary={`Installed: ${state.currentVersion}`} title="Updates">
      {status._tag !== "Unsupported" && (
        <ToggleRow
          label="Look for new releases (at start, every 6 hours, and on return after 30 minutes)"
          onChange={(isEnabled) => act(updates.bridge.setEnabled(isEnabled))}
          value={state.isEnabled}
        />
      )}
      <Text
        style={
          status._tag === "Failed" || (status._tag === "Ready" && status.newerFailure !== null)
            ? styles.error
            : styles.muted
        }
      >
        {statusTextOf(state)}
      </Text>
      {status._tag !== "Unsupported" && state.isEnabled && (
        <Text style={styles.muted}>{lastCheckedTextOf(state.lastCheckedAt, Date.now())}</Text>
      )}
      {(status._tag === "Ready" || (status._tag === "Available" && state.isEnabled)) && (
        <View style={local.notes}>
          <Text selectable style={local.notesText}>
            {status.notes === "" ? "This release has no notes." : status.notes}
          </Text>
        </View>
      )}
      {error !== null && <Text style={styles.error}>{error}</Text>}
      <View style={local.actions}>
        {status._tag === "Ready" && (
          <Button
            label={updates.bridge.platform === "android" ? "Install update" : "Restart and update"}
            onPress={() => setAsking(status.version)}
          />
        )}
        {status._tag === "Available" && state.isEnabled && (
          <Button label="Download anyway" onPress={() => setAsking(status.version)} />
        )}
        {status._tag === "Failed" && status.pageUrl !== null && (
          <Button
            isPrimary={false}
            label="Open the release page"
            onPress={() => void act(updates.bridge.openReleasePage(status.pageUrl ?? ""))}
          />
        )}
        <Button
          isDisabled={!canCheckNow(state)}
          isPrimary={false}
          label="Check now"
          onPress={() => void act(updates.bridge.check())}
        />
      </View>
      {(status._tag === "Ready" || (status._tag === "Available" && state.isEnabled)) && asking === status.version && (
        <UpdateModal bridge={updates.bridge} onClose={() => setAsking(null)} update={status} />
      )}
    </SettingsCard>
  );
}

const useLocalStyles = makeThemedStyles((colors, { fonts, outlineWidth, radii }) => {
  const outline = outlineOf(colors, outlineWidth);
  return {
    actions: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
    notes: { ...outline, backgroundColor: colors.page, borderRadius: radii.md, padding: 10 },
    notesText: { color: colors.text, fontFamily: fonts.sans, fontSize: fontSizes.md, lineHeight: 19 },
  };
});
