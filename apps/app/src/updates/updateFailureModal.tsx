import { useState } from "react";
import { Modal, Pressable, Text, View } from "react-native";
import { messageOf } from "../foundation/client";
import type { AppUpdatesBridge } from "../foundation/updateState";
import { Backdrop } from "../ui/backdrop";
import type { UpdateFailureNotice } from "./noticeRules";
import { useUpdateModalStyles } from "./updateModalStyles";

/**
 * What the phone's top bar opens on a failed update: the reason in full, the release page to install by hand, and,
 * while checking is on, **Try again**.
 */
export function UpdateFailureModal({
  bridge,
  canRetry,
  failure,
  onClose,
}: {
  bridge: AppUpdatesBridge;
  canRetry: boolean;
  failure: UpdateFailureNotice;
  onClose: () => void;
}) {
  const local = useUpdateModalStyles();
  const [error, setError] = useState<string | null>(null);
  const act = (request: Promise<unknown>) => void request.catch((reason) => setError(messageOf(reason)));
  return (
    <Modal accessibilityLabel="The update failed" animationType="fade" onRequestClose={onClose} transparent visible>
      <View style={local.backdrop}>
        <Backdrop label="Close" onPress={onClose} />
        <View accessibilityRole="alert" style={local.menu}>
          <Text style={local.title}>The update failed</Text>
          <Text selectable style={local.body}>
            {failure.message}
          </Text>
          {error !== null && <Text style={local.error}>{error}</Text>}
          <View style={local.footer}>
            <Pressable accessibilityRole="button" onPress={onClose} style={local.button}>
              <Text style={local.buttonText}>Close</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => act(bridge.openReleasePage(failure.pageUrl))}
              style={local.button}
            >
              <Text style={local.buttonText}>Open the release page</Text>
            </Pressable>
            {canRetry && (
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  act(bridge.check());
                  onClose();
                }}
                style={local.done}
              >
                <Text style={local.doneText}>Try again</Text>
              </Pressable>
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
}
