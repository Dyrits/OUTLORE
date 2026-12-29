import { Text, View } from "react-native";
import { fontSizes, makeThemedStyles, useTheme } from "../foundation/theme";
import { type RealmCard, useRealms } from "../realms";
import { ActionMenu } from "../ui/actionMenu";
import { SettingsIcon } from "../ui/settingsIcons";
import { AttentionMark } from "./attentionMark";
import { CrestArtView } from "./crestArtView";
import { useCrestPillStyle } from "./crestPillPreference";
import { crestKeyOf, crestLabelOf, crestPillRealmsOf, realmCardOfKey } from "./crestPillRealms";

/** Props for the sidebar's Realm row, which switches the active one. */
export type CrestSwitcherProps = {
  /** The Realm on show, which the row names. */
  readonly activeRealm: Pick<RealmCard, "hostId" | "id">;
  readonly onAddRealm: () => void;
  readonly realms: ReadonlyArray<RealmCard>;
  /** Switches the active Realm to the card the owner chose in the list. */
  readonly switchRealm: (card: RealmCard) => void;
};

/**
 * The Realm in use, named with its host, which opens the list of every Realm and the way to a new one (CHG-1090). The
 * owner's Crest style decides what marks them: each Realm's Crest, or a dot.
 */
export function CrestSwitcher({ activeRealm, onAddRealm, realms, switchRealm }: CrestSwitcherProps) {
  const style = useCrestPillStyle();
  const { colors } = useTheme();
  const local = useLocalStyles();
  const { hostFailures, needsOwner } = useRealms();
  const activeKey = crestKeyOf(activeRealm);
  const listed = crestPillRealmsOf(realms, { hostFailures, needsOwner });
  const active = listed.find((realm) => realm.key === activeKey);
  const hostName = realmCardOfKey(realms, activeKey)?.hostName;
  const isAnotherAsking = listed.some((realm) => realm.key !== activeKey && realm.hasAttention === true);
  // Each Realm keeps its marks: needs the owner at the top corner, unreachable at the bottom one (acceptance 13).
  const markOf = (realm: (typeof listed)[number], size: number) => (
    <View style={local.mark}>
      {style === "Dots" ? (
        <View style={[local.dot, realm.key === activeKey && local.dotActive, !realm.isReachable && local.dotDimmed]} />
      ) : (
        <CrestArtView isDimmed={!realm.isReachable} name={realm.name} number={realm.crest.number} size={size} />
      )}
      {!realm.isReachable && <View style={local.unreachable} testID="crest-unreachable" />}
      {realm.hasAttention === true && <AttentionMark place="small" />}
    </View>
  );
  return (
    <ActionMenu
      accessibilityLabel={
        active === undefined
          ? "Realms"
          : `Realm ${crestLabelOf({ ...active, ...(hostName === undefined ? {} : { hostName }) })}${isAnotherAsking ? ". Another needs you" : ""}`
      }
      actions={[
        ...listed.map((realm) => ({
          isChecked: realm.key === activeKey,
          label: crestLabelOf(realm),
          mark: markOf(realm, 20),
          onPress: () => {
            const card = realmCardOfKey(realms, realm.key);
            if (card !== null) switchRealm(card);
          },
        })),
        {
          label: "New Realm",
          mark: <SettingsIcon name="plus" size={18} tint={colors.textSecondary} />,
          onPress: onAddRealm,
          startsGroup: true,
        },
      ]}
      buttonStyle={local.row}
      mark={
        <>
          {active !== undefined && markOf(active, 22)}
          <Text numberOfLines={1} style={local.name}>
            {active?.name ?? "Realms"}
            {hostName !== undefined && hostName !== "" && <Text style={local.host}> · {hostName}</Text>}
          </Text>
          {isAnotherAsking && <AttentionMark place="small" />}
          <Text style={local.host}>⌄</Text>
        </>
      }
      width={300}
    />
  );
}

const useLocalStyles = makeThemedStyles((colors, { fonts, radii }) => ({
  dot: { borderColor: colors.textSecondary, borderRadius: radii.pill, borderWidth: 1.5, height: 8, width: 8 },
  dotActive: { backgroundColor: colors.text, borderColor: colors.text },
  dotDimmed: { opacity: 0.4 },
  host: { color: colors.textMuted, fontFamily: fonts.sans, fontSize: fontSizes.md },
  mark: { alignItems: "center", justifyContent: "center", minWidth: 22 },
  name: { color: colors.text, flex: 1, fontFamily: fonts.sans, fontSize: fontSizes.base },
  row: {
    alignItems: "center",
    borderRadius: radii.lg,
    flexDirection: "row",
    gap: 10,
    height: 40,
    justifyContent: "flex-start",
    paddingHorizontal: 10,
    width: "100%",
  },
  unreachable: {
    backgroundColor: colors.danger,
    borderColor: colors.surface,
    borderRadius: radii.pill,
    borderWidth: 1.5,
    bottom: -2,
    height: 8,
    position: "absolute",
    right: -2,
    width: 8,
  },
}));
