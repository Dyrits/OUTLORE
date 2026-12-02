import { Pressable, Text, View } from "react-native";
import { useStyles } from "../foundation/styles";
import { fontSizes, fonts, makeThemedStyles, radii } from "../foundation/theme";
import { Button } from "../ui/button";
import { handCursor } from "../ui/pointer";
import { SettingsCard, SettingsRule } from "./settingsParts";

/** A known host listed in the Workshop Hosts card. */
export type HostCardItem = {
  readonly address?: string | null;
  readonly id: string;
  readonly isLocal?: boolean;
  readonly isReachable?: boolean;
  readonly name: string;
};

/** Props for the Workshop Hosts card. */
export type HostsCardProps = {
  readonly activeHostId: string | null;
  readonly hosts: readonly HostCardItem[];
  readonly onAddHost: () => void;
  readonly onChooseHost: (hostId: string) => void;
};

const hostDetailOf = (host: HostCardItem): string => {
  const status =
    host.isLocal === true
      ? "This computer"
      : host.isReachable === false
        ? "Unreachable"
        : host.isReachable === true
          ? "Reachable"
          : "Paired host";
  const trimmedAddress = host.address?.trim() ?? "";
  return trimmedAddress.length > 0 ? `${trimmedAddress} · ${status}` : status;
};

/** Lists every known host in the Workshop, marks the active one, lets the owner switch hosts, and adds new hosts. */
export function HostsCard({ activeHostId, hosts, onAddHost, onChooseHost }: HostsCardProps) {
  const styles = useStyles();
  const local = useLocalStyles();
  const summary = hosts.length === 1 ? "1 host" : `${hosts.length} hosts`;

  return (
    <SettingsCard icon="monitor" summary={summary} title="Hosts">
      <Text style={styles.muted}>
        Switch between this computer and paired hosts, or pair a new host for its Realms.
      </Text>
      {hosts.length === 0 ? (
        <Text style={styles.muted}>No hosts paired yet.</Text>
      ) : (
        <View style={local.list}>
          {hosts.map((host, index) => {
            const isActive = host.id === activeHostId || (activeHostId === null && host.isLocal === true);
            const isUnreachable = host.isReachable === false;
            return (
              <View key={host.id}>
                {index > 0 && <SettingsRule />}
                <Pressable
                  accessibilityLabel={`${host.name}, ${hostDetailOf(host)}${isActive ? ", active" : ""}`}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isActive }}
                  onPress={() => onChooseHost(host.id)}
                  style={({ pressed }) => [local.row, isActive && local.rowActive, pressed && local.rowPressed]}
                >
                  <View
                    style={[
                      local.dot,
                      isActive ? local.dotActive : isUnreachable ? local.dotUnreachable : local.dotIdle,
                    ]}
                  />
                  <View style={local.rowText}>
                    <View style={local.nameLine}>
                      <Text numberOfLines={1} style={[local.name, isActive && local.nameActive]}>
                        {host.name}
                      </Text>
                      {isActive && (
                        <View style={local.activeBadge}>
                          <Text style={local.activeBadgeText}>Active</Text>
                        </View>
                      )}
                    </View>
                    <Text numberOfLines={1} style={[local.detail, isUnreachable && local.detailUnreachable]}>
                      {hostDetailOf(host)}
                    </Text>
                  </View>
                  {isActive && <Text style={local.check}>✓</Text>}
                </Pressable>
              </View>
            );
          })}
        </View>
      )}
      <SettingsRule />
      <View style={local.actions}>
        <Button isPrimary={false} label="Add a host" onPress={onAddHost} />
      </View>
    </SettingsCard>
  );
}

const useLocalStyles = makeThemedStyles((colors) => ({
  actions: { alignItems: "flex-start", flexDirection: "row" },
  activeBadge: {
    backgroundColor: colors.accentSoft,
    borderRadius: radii.pill,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  activeBadgeText: { color: colors.accentText, fontFamily: fonts.sans, fontSize: fontSizes.xs, fontWeight: "600" },
  check: { color: colors.accentText, fontFamily: fonts.sans, fontSize: fontSizes.md, fontWeight: "700" },
  detail: { color: colors.textMuted, fontFamily: fonts.sans, fontSize: fontSizes.sm },
  detailUnreachable: { color: colors.dangerText },
  dot: { borderRadius: 5, height: 10, width: 10 },
  dotActive: { backgroundColor: colors.success },
  dotIdle: { backgroundColor: colors.edge },
  dotUnreachable: { backgroundColor: colors.danger },
  list: { gap: 2 },
  name: { color: colors.text, flexShrink: 1, fontFamily: fonts.sans, fontSize: fontSizes.base, fontWeight: "600" },
  nameActive: { color: colors.accentText },
  nameLine: { alignItems: "center", flexDirection: "row", gap: 8 },
  row: {
    alignItems: "center",
    borderRadius: radii.md,
    flexDirection: "row",
    gap: 12,
    paddingHorizontal: 10,
    paddingVertical: 10,
    ...handCursor,
  },
  rowActive: { backgroundColor: colors.controlActive },
  rowPressed: { backgroundColor: colors.controlHover },
  rowText: { flex: 1, gap: 2, minWidth: 0 },
}));
