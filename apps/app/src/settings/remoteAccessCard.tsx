import type { PairingCode } from "@outlore/contracts";
import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import type { ServiceClient } from "../foundation/client";
import { useActiveHost } from "../foundation/hostContext";
import { useStyles } from "../foundation/styles";
import { useTheme } from "../foundation/theme";
import { useOwnerAction } from "../foundation/useOwnerAction";
import { useServiceQuery } from "../foundation/useServiceQuery";
import { Button } from "../ui/button";
import { CardRows } from "../ui/cardRows";
import { Toggle } from "../ui/controls";
import { SettingsIcon } from "../ui/settingsIcons";
import { PairingBlock } from "./pairingBlock";
import { RelayChoice } from "./relayChoice";
import { deviceLineOf, relayStatusTextOf } from "./remoteAccess";
import { useRemoteAccessStyles } from "./remoteAccessStyles";
import { SettingsCard } from "./settingsParts";
import { SettingsRow } from "./settingsRows";

/**
 * Workshop's Remote access section: whether other devices may pair with this computer, a pairing
 * code to give to another Outlore, and the devices already paired, each with a Disconnect (device-pairing).
 */
export function RemoteAccessCard({ client }: { client: ServiceClient }) {
  const styles = useStyles();
  const host = useActiveHost();
  if (host.hostId !== null) {
    return (
      <SettingsCard title="Paired devices">
        <Text style={styles.muted}>
          Paired devices are managed on {host.name} itself. Switch to this computer in the host menu to manage the
          devices paired with it.
        </Text>
      </SettingsCard>
    );
  }
  return <RemoteAccessOnHost client={client} />;
}

function RemoteAccessOnHost({ client }: { client: ServiceClient }) {
  const styles = useStyles();
  const { colors } = useTheme();
  const remoteAccessStyles = useRemoteAccessStyles();
  const { data: view, error: readError } = useServiceQuery(client, { _tag: "ReadRemoteAccess" });
  const { data: settings } = useServiceQuery(client, { _tag: "ReadSettings" });
  const [pairing, setPairing] = useState<PairingCode | null>(null);
  // Each switch takes its own newest answer, so one never hides the other's refusal; a button is sent once however
  // fast it is pressed.
  const pairedSwitch = useOwnerAction({ concurrency: "latest" });
  const terminalsSwitch = useOwnerAction({ concurrency: "latest" });
  const buttons = useOwnerAction();
  const [now, setNow] = useState(() => Date.now());
  // The clock behind "expires in" and "last active" moves on once a minute.
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);

  const flip = (which: typeof pairedSwitch, work: () => Promise<unknown>) => {
    buttons.clearError();
    void which.run(work);
  };
  const attempt = (work: () => Promise<unknown>) => {
    pairedSwitch.clearError();
    terminalsSwitch.clearError();
    void buttons.run(work);
  };
  // Each refusal is said by what was pressed: under the switches, or in the devices' card.
  const switchFailure = pairedSwitch.error ?? terminalsSwitch.error;
  if (view === null) {
    return (
      <SettingsCard title="Paired devices">
        <Text style={readError === null ? styles.muted : styles.error}>{readError ?? "Reading…"}</Text>
      </SettingsCard>
    );
  }
  return (
    <>
      <CardRows>
        <SettingsRow
          note={
            <Text accessibilityLabel="Relay status" style={remoteAccessStyles.label}>
              {relayStatusTextOf(view.status, view.isEnabled)}
            </Text>
          }
          summary="Phones, browsers and other desktops reach this computer through an encrypted relay."
          title="Allow paired devices"
        >
          <Toggle
            label="Allow paired devices"
            onValueChange={(isEnabled) => {
              if (!isEnabled) setPairing(null);
              flip(pairedSwitch, () => client.request({ _tag: "SetRemoteAccess", isEnabled }));
            }}
            value={view.isEnabled}
          />
        </SettingsRow>
        <SettingsRow
          summary="A shell they open runs inside this computer's sandbox, writing only in its conversation's folder."
          title="Allow terminals from paired devices"
        >
          <Toggle
            label="Allow terminals from paired devices"
            onValueChange={(shouldAllowRemoteTerminals) =>
              flip(terminalsSwitch, () =>
                client.request({ _tag: "ChangeSettings", change: { shouldAllowRemoteTerminals } }),
              )
            }
            value={settings?.shouldAllowRemoteTerminals === true}
          />
        </SettingsRow>
      </CardRows>
      {switchFailure !== null && <Text style={styles.error}>{switchFailure}</Text>}
      <SettingsCard
        summary="Disconnecting one ends its connection at once and forgets it; it can pair again with a new code."
        title="Paired devices"
      >
        {view.devices.length === 0 && <Text style={styles.muted}>No device is paired with this computer.</Text>}
        {view.devices.map((device) => (
          <View key={device.id} style={remoteAccessStyles.device}>
            <SettingsIcon name="monitor" size={18} tint={colors.textMuted} />
            <View style={remoteAccessStyles.deviceText}>
              <Text style={styles.body}>{device.name}</Text>
              <Text style={styles.muted}>{deviceLineOf(device, now)}</Text>
            </View>
            <Button
              isPrimary={false}
              label="Disconnect"
              onPress={() => attempt(() => client.request({ _tag: "DisconnectDevice", deviceId: device.id }))}
            />
          </View>
        ))}
        <View style={remoteAccessStyles.row}>
          <Button
            isDisabled={!view.isEnabled}
            label="Pair a device"
            onPress={() => attempt(() => client.request({ _tag: "CreatePairingCode" }).then(setPairing))}
          />
          {!view.isEnabled && <Text style={styles.muted}>Turn on Allow paired devices first.</Text>}
        </View>
        {pairing !== null && <PairingBlock key={pairing.code} now={now} pairing={pairing} />}
        {buttons.error !== null && <Text style={styles.error}>{buttons.error}</Text>}
      </SettingsCard>
      <SettingsCard title="Relay">
        <RelayChoice client={client} deviceCount={view.devices.length} view={view} />
      </SettingsCard>
    </>
  );
}
