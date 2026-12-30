import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { messageOf } from "../foundation/client";
import { useStyles } from "../foundation/styles";
import { fontSizes, makeThemedStyles } from "../foundation/theme";
import { Button } from "../ui/button";
import { handCursor } from "../ui/pointer";
import { SettingsRule } from "../ui/settingsRule";
import { SettingsCard } from "./settingsParts";

/** A known host listed in the Workshop Hosts card. */
export type HostCardItem = {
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
  readonly onRemoveHost?: (hostId: string) => Promise<void> | void;
};

const hostDetailOf = (host: HostCardItem): string => {
  if (host.isLocal === true) return "This computer";
  if (host.isReachable === false) return "Unreachable";
  if (host.isReachable === true) return "Reachable";
  return "Paired host";
};

/** Lists every known host in the Workshop, marks the active one, lets the owner switch, add, or remove paired hosts. */
export function HostsCard({ activeHostId, hosts, onAddHost, onChooseHost, onRemoveHost }: HostsCardProps) {
  const styles = useStyles();
  const local = useLocalStyles();
  const [confirmingHostId, setConfirmingHostId] = useState<string | null>(null);
  const [removingHostId, setRemovingHostId] = useState<string | null>(null);
  const [removeError, setRemoveError] = useState<string | null>(null);
  const summary = hosts.length === 1 ? "1 host" : `${hosts.length} hosts`;

  const confirmRemove = (hostId: string) => {
    if (onRemoveHost === undefined) return;
    setRemovingHostId(hostId);
    setRemoveError(null);
    Promise.resolve(onRemoveHost(hostId)).then(
      () => {
        setConfirmingHostId((current) => (current === hostId ? null : current));
        setRemovingHostId((current) => (current === hostId ? null : current));
      },
      (reason) => {
        setRemoveError(messageOf(reason));
        setRemovingHostId((current) => (current === hostId ? null : current));
      },
    );
  };

  return (
    <SettingsCard summary={summary} title="Hosts">
      <Text style={styles.muted}>
        Switch between this computer and paired hosts, or pair a new host for its Realms.
      </Text>
      {removeError !== null && (
        <Text accessibilityRole="alert" style={styles.error}>
          {removeError}
        </Text>
      )}
      {hosts.length === 0 ? (
        <Text style={styles.muted}>No hosts paired yet.</Text>
      ) : (
        <View style={local.list}>
          {hosts.map((host, index) => {
            const isActive = host.id === activeHostId || (activeHostId === null && host.isLocal === true);
            const isUnreachable = host.isReachable === false;
            const isConfirming = confirmingHostId === host.id;
            const isRemoving = removingHostId === host.id;
            const canRemove = host.isLocal !== true && onRemoveHost !== undefined;
            const detail = hostDetailOf(host);
            return (
              <View key={host.id}>
                {index > 0 && <SettingsRule />}
                <View style={local.rowContainer}>
                  <Pressable
                    accessibilityLabel={`${host.name}, ${detail}${isActive ? ", active" : ""}`}
                    accessibilityRole="button"
                    accessibilityState={{ selected: isActive }}
                    aria-current={isActive}
                    onPress={() => onChooseHost(host.id)}
                    style={({ pressed }) => [local.row, isActive && local.rowActive, pressed && local.rowPressed]}
                  >
                    <View
                      style={[
                        local.dot,
                        isUnreachable ? local.dotUnreachable : isActive ? local.dotActive : local.dotIdle,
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
                        {detail}
                      </Text>
                    </View>
                    {isActive && <Text style={local.check}>✓</Text>}
                  </Pressable>
                  {canRemove && !isConfirming && (
                    <Pressable
                      accessibilityLabel={`Remove ${host.name}`}
                      accessibilityRole="button"
                      onPress={() => {
                        setRemoveError(null);
                        setConfirmingHostId(host.id);
                      }}
                      style={({ pressed }) => [local.removeTrigger, pressed && local.rowPressed]}
                    >
                      <Text style={local.removeText}>Remove</Text>
                    </Pressable>
                  )}
                </View>
                {canRemove && isConfirming && (
                  <View style={local.confirmBox}>
                    <Text style={styles.muted}>
                      Forget {host.name} and its cached Realms from this device? You can pair again later with a new
                      code.
                    </Text>
                    <View style={local.confirmActions}>
                      <Button
                        isDisabled={isRemoving}
                        label={isRemoving ? "Removing…" : "Remove host"}
                        onPress={() => confirmRemove(host.id)}
                      />
                      <Button
                        isDisabled={isRemoving}
                        isPrimary={false}
                        label="Cancel"
                        onPress={() => setConfirmingHostId(null)}
                      />
                    </View>
                  </View>
                )}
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

const useLocalStyles = makeThemedStyles((colors, { fonts, radii }) => ({
  actions: { alignItems: "flex-start", flexDirection: "row" },
  activeBadge: {
    backgroundColor: colors.accentSoft,
    borderRadius: radii.pill,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  activeBadgeText: { color: colors.accentText, fontFamily: fonts.sans, fontSize: fontSizes.xs, fontWeight: "600" },
  check: { color: colors.accentText, fontFamily: fonts.sans, fontSize: fontSizes.md, fontWeight: "700" },
  confirmActions: { flexDirection: "row", gap: 8 },
  confirmBox: {
    backgroundColor: colors.control,
    borderColor: colors.edge,
    borderRadius: radii.md,
    borderWidth: 1,
    gap: 8,
    marginTop: 6,
    padding: 10,
  },
  detail: { color: colors.textMuted, fontFamily: fonts.sans, fontSize: fontSizes.sm },
  detailUnreachable: { color: colors.dangerText },
  dot: { borderRadius: 5, height: 10, width: 10 },
  dotActive: { backgroundColor: colors.success },
  dotIdle: { backgroundColor: colors.borderStrong },
  dotUnreachable: { backgroundColor: colors.danger },
  list: { gap: 2 },
  name: { color: colors.text, flexShrink: 1, fontFamily: fonts.sans, fontSize: fontSizes.base, fontWeight: "600" },
  nameActive: { color: colors.accentText },
  nameLine: { alignItems: "center", flexDirection: "row", gap: 8 },
  removeText: { color: colors.dangerText, fontFamily: fonts.sans, fontSize: fontSizes.sm, fontWeight: "600" },
  removeTrigger: { borderRadius: radii.md, paddingHorizontal: 10, paddingVertical: 8, ...handCursor },
  row: {
    alignItems: "center",
    borderRadius: radii.md,
    flex: 1,
    flexDirection: "row",
    gap: 12,
    paddingHorizontal: 10,
    paddingVertical: 10,
    ...handCursor,
  },
  rowActive: { backgroundColor: colors.controlActive },
  rowContainer: { alignItems: "center", flexDirection: "row", gap: 8 },
  rowPressed: { backgroundColor: colors.controlHover },
  rowText: { flex: 1, gap: 2, minWidth: 0 },
}));
