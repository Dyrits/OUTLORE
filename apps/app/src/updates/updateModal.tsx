import { useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { messageOf } from "../foundation/client";
import type { AppUpdatesBridge, UpdateStatus } from "../foundation/updateState";
import {
  androidInstallWarningOf,
  downloadSizeOf,
  installAllowanceText,
  restartWarningOf,
} from "../foundation/updateText";
import { useUpdateModalStyles } from "./updateModalStyles";

/** An update the owner is asked about: one that is downloaded, or, on the phone's mobile data, one that waits. */
export type UpdateQuestion = Extract<UpdateStatus, { _tag: "Available" | "Ready" }>;

/**
 * The question before an update installs: the release's notes as written, what the install costs, and **Restart and
 * update** (desktop) or **Install update** (phone) or **Later**. Nothing installs without this answer (app-updates,
 * Download in the background). On the phone a release found on mobile data is asked about first: **Download anyway**.
 */
export function UpdateModal({
  bridge,
  onClose,
  update,
}: {
  bridge: AppUpdatesBridge;
  onClose: () => void;
  update: UpdateQuestion;
}) {
  const local = useUpdateModalStyles();
  const [error, setError] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  // On the phone Android must first be allowed, once, to install an update of this app.
  const [isAskingAllowance, setIsAskingAllowance] = useState(false);
  const [hasOpenedSettings, setHasOpenedSettings] = useState(false);
  const { notes, version } = update;
  const fail = (reason: unknown) => {
    setError(messageOf(reason));
    setIsBusy(false);
  };
  const act = (request: () => Promise<unknown>, after?: () => void) => {
    setIsBusy(true);
    setError(null);
    request().then(() => {
      after?.();
      setIsBusy(false);
    }, fail);
  };
  const android = bridge.platform === "android" ? bridge : null;
  const install = () => {
    if (android === null) {
      // The desktop app quits once the install starts, so the button stays busy.
      setIsBusy(true);
      return void bridge.install().then(() => setError(null), fail);
    }
    act(async () => {
      if (!(await android.canInstall())) return setIsAskingAllowance(true);
      await android.install();
    });
  };
  const content = (() => {
    if (android !== null && update._tag === "Available")
      return {
        action: () => act(() => android.download(), onClose),
        actionLabel: "Download anyway",
        body: `You are on mobile data, so Outlore has not downloaded this update. It is ${downloadSizeOf(update.sizeBytes)}.`,
        busyLabel: "Downloading…",
        title: `Download ${version}?`,
      };
    if (android !== null)
      return {
        action: install,
        actionLabel: "Install update",
        body: androidInstallWarningOf(version),
        busyLabel: "Opening Android…",
        title: `Install ${version}?`,
      };
    return {
      action: install,
      actionLabel: "Restart and update",
      body: restartWarningOf(version),
      busyLabel: "Restarting…",
      title: `Update to ${version}?`,
    };
  })();
  return (
    <Modal animationType="fade" onRequestClose={onClose} transparent visible>
      <View style={local.backdrop}>
        <Pressable accessibilityLabel="Later" onPress={onClose} style={StyleSheet.absoluteFill} />
        <View accessibilityRole="alert" style={local.menu}>
          <Text style={local.title}>{isAskingAllowance ? "Allow Outlore to install updates" : content.title}</Text>
          {!isAskingAllowance && (
            <>
              <Text style={local.heading}>What's new</Text>
              <ScrollView style={local.notes}>
                <Text selectable style={local.notesText}>
                  {notes === "" ? "This release has no notes." : notes}
                </Text>
              </ScrollView>
            </>
          )}
          <Text style={local.body}>{isAskingAllowance ? installAllowanceText : content.body}</Text>
          {update._tag === "Ready" && update.newerFailure !== undefined && (
            <Text style={local.error}>The last look for a newer release failed: {update.newerFailure}</Text>
          )}
          {update._tag === "Ready" && update.newerNote !== undefined && (
            <Text style={local.body}>{update.newerNote}</Text>
          )}
          {error !== null && <Text style={local.error}>{error}</Text>}
          <View style={local.footer}>
            {isAskingAllowance ? (
              <>
                <Pressable
                  accessibilityRole="button"
                  disabled={isBusy}
                  onPress={() => android !== null && act(() => android.openReleasePage(update.pageUrl))}
                  style={local.button}
                >
                  <Text style={local.buttonText}>Open the release page</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  disabled={isBusy}
                  onPress={() =>
                    android !== null &&
                    act(
                      () => android.allowInstalling(),
                      () => setHasOpenedSettings(true),
                    )
                  }
                  style={[local.done, isBusy && local.doneOff]}
                >
                  <Text style={local.doneText}>Open Android's setting</Text>
                </Pressable>
                {hasOpenedSettings && (
                  <Pressable
                    accessibilityRole="button"
                    disabled={isBusy}
                    onPress={install}
                    style={[local.done, isBusy && local.doneOff]}
                  >
                    <Text style={local.doneText}>Install update</Text>
                  </Pressable>
                )}
              </>
            ) : (
              <>
                <Pressable accessibilityRole="button" disabled={isBusy} onPress={onClose} style={local.button}>
                  <Text style={local.buttonText}>Later</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  disabled={isBusy}
                  onPress={content.action}
                  style={[local.done, isBusy && local.doneOff]}
                >
                  <Text style={local.doneText}>{isBusy ? content.busyLabel : content.actionLabel}</Text>
                </Pressable>
              </>
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
}
