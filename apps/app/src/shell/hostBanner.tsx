import { Pressable, Text, View } from "react-native";
import type { ServiceClient } from "../foundation/client";
import { HostUpdateOffer, UpdateNotice } from "../updates";
import { useAppStyles } from "./appStyles";
import type { HostConnectionStatus } from "./connectingScreen";

/** Props for the inline failure banner shown above the shell when a live host drops. */
export type HostBannerProps = {
  readonly hostId: string | null;
  readonly hostName: string;
  readonly isBrowser: boolean;
  readonly onOpenAddHost: () => void;
  readonly onRetry: () => void;
  readonly onUseComputer: () => void;
  readonly openUpdateLink: () => Promise<ServiceClient>;
  readonly status: HostConnectionStatus;
};

/** Renders the alert banner when the active host link fails while the shell stays open. */
export function HostBanner({
  hostId,
  hostName,
  isBrowser,
  onOpenAddHost,
  onRetry,
  onUseComputer,
  openUpdateLink,
  status,
}: HostBannerProps) {
  const styles = useAppStyles();
  if (status.failure === null) return null;
  return (
    <View accessibilityRole="alert" style={styles.banner}>
      <Text numberOfLines={2} style={styles.bannerText}>
        {hostName}: {status.failure}
        {status.isRetrying ? " Trying again…" : ""}
      </Text>
      {status.hasReleaseMismatch && <UpdateNotice hasReleaseMismatch />}
      {status.hasReleaseMismatch && <HostUpdateOffer key={hostId} onUpdated={onRetry} openLink={openUpdateLink} />}
      {status.canRetry && (
        <Pressable accessibilityRole="button" onPress={onRetry}>
          <Text style={styles.bannerLink}>Retry</Text>
        </Pressable>
      )}
      {isBrowser ? (
        status.canPair && (
          <Pressable accessibilityRole="button" onPress={onOpenAddHost}>
            <Text style={styles.bannerLink}>Pair again</Text>
          </Pressable>
        )
      ) : (
        <Pressable accessibilityRole="button" onPress={onUseComputer}>
          <Text style={styles.bannerLink}>Use this computer</Text>
        </Pressable>
      )}
    </View>
  );
}
