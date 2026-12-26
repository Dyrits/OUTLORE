import type { KnownHost } from "@outlore/contracts";
import { useEffect, useRef, useState } from "react";
import { Modal, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { messageOf } from "../foundation/client";
import { type PairingOffer, scannedOfferOf } from "../foundation/pairingOffer";
import { useTheme } from "../foundation/theme";
import { Backdrop } from "../ui/backdrop";
import { Button } from "../ui/button";
import { DialogFooter } from "../ui/outpostDialog";
import { RowIcon } from "../ui/rowIcons";
import { useAddHostStyles } from "./addHostStyles";
import { canScanQrCode, QrScanner } from "./qrScanner";

/**
 * The dialog that pairs this installation with a host: the pairing code the host shows, pasted or scanned, and the
 * name this computer will have in the host's list of devices (device-pairing, Behavior). A device with no host yet
 * gets it as its whole screen.
 */
export function AddHostModal({
  computerName,
  deviceNoun = "computer",
  isRequired = false,
  offer = null,
  onCancel,
  onPair,
}: {
  /** The name offered for this computer. */
  computerName: string;
  /** What this device is called in the dialog: a browser or a phone is not a computer. */
  deviceNoun?: "browser" | "computer" | "phone";
  /** A browser with no host has nothing else to show, so the dialog cannot be dismissed. */
  isRequired?: boolean;
  /** A pairing link that opened the app: its code is filled in, and a browser with no host pairs with it at once. */
  offer?: PairingOffer | null;
  onCancel?: () => void;
  /** Pairs with the host and resolves with it; rejects with the reason the owner reads. `code` is a code or a link. */
  onPair: (code: string, deviceName: string) => Promise<KnownHost>;
}) {
  const { colors } = useTheme();
  const local = useAddHostStyles();
  const [code, setCode] = useState(offer?.code ?? "");
  const [name, setName] = useState(computerName);
  const [error, setError] = useState<string | null>(null);
  // The phone's scanner read a QR code: its code replaces the field and its notice names the relay, then it waits for Pair.
  const [isScanning, setIsScanning] = useState(false);
  const [scanned, setScanned] = useState<PairingOffer | null>(null);
  const shown = scanned ?? offer;
  const takeScan = (text: string) => {
    const next = scannedOfferOf(text);
    setIsScanning(false);
    if (next === null) return;
    setScanned(next);
    setCode(next.code);
    setError(null);
  };
  const [isBusy, setIsBusy] = useState(false);
  const isReady = code.trim() !== "" && name.trim() !== "" && !isBusy;
  const pair = () => {
    setIsBusy(true);
    setError(null);
    onPair(code.trim(), name.trim()).then(
      () => setIsBusy(false),
      (reason) => {
        setIsBusy(false);
        setError(messageOf(reason));
      },
    );
  };
  // A link that opened the web app of a browser with no host pairs by itself, once; a failure stays on screen with the
  // code in place, so the owner reads why and can try again or paste another.
  const hasPairedAtOnce = useRef(false);
  // biome-ignore lint/correctness/useExhaustiveDependencies: it runs once, when the dialog opens with such a link.
  useEffect(() => {
    if (offer?.shouldPairAtOnce !== true || hasPairedAtOnce.current) return;
    hasPairedAtOnce.current = true;
    pair();
  }, []);
  // With a camera the scan is the way in until a code is in the field.
  const isScanFirst = canScanQrCode && code.trim() === "";
  const scan = canScanQrCode && (
    <Button isLarge={isRequired} isPrimary={isScanFirst} label="Scan the QR code" onPress={() => setIsScanning(true)} />
  );
  const fields = (
    <>
      {shown !== null && shown.notice !== "" && <Text style={local.notice}>{shown.notice}</Text>}
      <TextInput
        accessibilityLabel="Pairing code or link"
        autoCapitalize="none"
        autoCorrect={false}
        autoFocus={!canScanQrCode}
        multiline
        onChangeText={setCode}
        placeholder={canScanQrCode ? "Or paste the pairing link or code" : "Paste the pairing link or code"}
        placeholderTextColor={colors.placeholder}
        style={[local.input, local.codeInput]}
        value={code}
      />
      <View style={local.field}>
        <Text style={local.label}>Name this {deviceNoun}</Text>
        <TextInput
          accessibilityLabel={`Name of this ${deviceNoun}`}
          maxLength={60}
          onChangeText={setName}
          style={local.input}
          value={name}
        />
      </View>
      {error !== null && (
        <Text accessibilityRole="alert" style={local.error}>
          {error}
        </Text>
      )}
    </>
  );
  const pairButton = (
    <Button
      isDisabled={!isReady}
      isLarge={isRequired}
      isPrimary={!isScanFirst}
      label={isBusy ? "Pairing…" : "Pair"}
      onPress={pair}
    />
  );
  const lifetime = <Text style={local.footnote}>A code works once and expires after ten minutes.</Text>;
  const where = "open Workshop, then Remote access, turn on Allow paired devices, and choose Pair a device.";
  // The scanner fills this same modal: a second one opened while this one is on screen can fail to appear on a phone.
  return (
    <Modal
      accessibilityLabel="Add a host"
      animationType="fade"
      onRequestClose={isScanning ? () => setIsScanning(false) : onCancel}
      transparent
      visible
    >
      {isScanning ? (
        <QrScanner onCancel={() => setIsScanning(false)} onScanned={takeScan} />
      ) : isRequired ? (
        <ScrollView contentContainerStyle={local.screen} keyboardShouldPersistTaps="handled" style={local.ground}>
          <View style={local.crest}>
            <Text style={local.crestLetter}>O</Text>
          </View>
          <Text accessibilityRole="header" style={local.screenTitle}>
            Connect to your computer
          </Text>
          <Text style={local.screenHelp}>Outlore runs on your computer. There, {where}</Text>
          {scan}
          {fields}
          {pairButton}
          {lifetime}
        </ScrollView>
      ) : (
        <View style={local.backdrop}>
          <Backdrop label="Cancel" onPress={onCancel} />
          <View style={local.panel}>
            <ScrollView contentContainerStyle={local.content} keyboardShouldPersistTaps="handled">
              <View style={local.heading}>
                <Text accessibilityRole="header" style={local.title}>
                  Add a host
                </Text>
                <Pressable accessibilityLabel="Close" accessibilityRole="button" onPress={onCancel} style={local.close}>
                  <RowIcon name="close" tint={colors.textMuted} />
                </Pressable>
              </View>
              <Text style={local.help}>On the other computer, {where}</Text>
              {scan}
              {fields}
              {lifetime}
              <DialogFooter>
                <Button isPrimary={false} isQuiet label="Cancel" onPress={() => onCancel?.()} />
                {pairButton}
              </DialogFooter>
            </ScrollView>
          </View>
        </View>
      )}
    </Modal>
  );
}
