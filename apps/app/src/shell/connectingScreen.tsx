import type { KnownHost } from "@outlore/contracts";
import type { ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import { CrestPill, crestKeyOf, crestPillRealmsOf, realmCardOfKey } from "../crest";
import type { ServiceClient } from "../foundation/client";
import { useRealmCreation } from "../realmManagement";
import { useRealms } from "../realms";
import { HostUpdateOffer, UpdateNotice } from "../updates";
import { AppStatusBar } from "./appStatusBar";
import { useAppStyles } from "./appStyles";

/** Connection status fields needed by the connecting screen and host banner. */
export type HostConnectionStatus = {
  readonly canPair: boolean;
  readonly canRetry: boolean;
  readonly canUseComputer: boolean;
  readonly failure: string | null;
  readonly hasReleaseMismatch: boolean;
  readonly isRetrying: boolean;
  readonly kind: string;
  readonly message: string;
};

/** Props for the connecting and unreachable-host screen shown above the shell. */
export type ConnectingScreenProps = {
  readonly addHostDialog: ReactNode;
  readonly hostId: string | null;
  readonly hosts: readonly KnownHost[];
  readonly onChooseHost: (hostId: string | null) => void;
  readonly onOpenAddHost: () => void;
  readonly onRetry: () => void;
  readonly openUpdateLink: () => Promise<ServiceClient>;
  readonly status: HostConnectionStatus;
};

/** Shows connecting progress or the unreachable-Realm screen with Retry and the Crest pill to switch away. */
export function ConnectingScreen({
  addHostDialog,
  hostId,
  hosts,
  onChooseHost,
  onOpenAddHost,
  onRetry,
  openUpdateLink,
  status,
}: ConnectingScreenProps) {
  const styles = useAppStyles();
  const { activeRealm, hostFailures, isUnreachable, needsOwner, realms, switchRealm } = useRealms();
  const { open: openRealmCreation } = useRealmCreation();
  const headline = isUnreachable ? `${activeRealm.name}'s host is unreachable` : status.message;

  return (
    <View style={styles.center}>
      <AppStatusBar />
      <Text style={styles.connecting}>{headline}</Text>
      {isUnreachable && status.failure !== null && <Text style={styles.connectingDetail}>{status.failure}</Text>}
      <UpdateNotice hasReleaseMismatch={status.hasReleaseMismatch} />
      {status.hasReleaseMismatch && <HostUpdateOffer key={hostId} onUpdated={onRetry} openLink={openUpdateLink} />}
      {status.canRetry && (
        <Pressable accessibilityRole="button" onPress={onRetry} style={styles.backButton}>
          <Text style={styles.backText}>Retry</Text>
        </Pressable>
      )}
      {status.canPair && (
        <Pressable accessibilityRole="button" onPress={onOpenAddHost} style={styles.backButton}>
          <Text style={styles.backText}>Pair again</Text>
        </Pressable>
      )}
      {hosts
        .filter((host) => host.id !== hostId)
        .map((host) => (
          <Pressable
            accessibilityRole="button"
            key={host.id}
            onPress={() => onChooseHost(host.id)}
            style={styles.backButton}
          >
            <Text style={styles.backText}>Connect to {host.name}</Text>
          </Pressable>
        ))}
      {status.canUseComputer && (
        <Pressable accessibilityRole="button" onPress={() => onChooseHost(null)} style={styles.backButton}>
          <Text style={styles.backText}>Back to this computer</Text>
        </Pressable>
      )}
      {realms.length > 0 && (
        <View style={styles.crestPillSlot}>
          <CrestPill
            activeKey={crestKeyOf(activeRealm)}
            onAddRealm={openRealmCreation}
            onSelectRealm={(key) => {
              const target = realmCardOfKey(realms, key);
              if (target !== null) switchRealm(target);
            }}
            realms={crestPillRealmsOf(realms, { hostFailures, needsOwner })}
          />
        </View>
      )}
      {addHostDialog}
    </View>
  );
}
