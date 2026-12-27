import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { AttentionMark, CrestArtView } from "../crest";
import { crestKeyOf, crestPillRealmsOf } from "../crest/crestPillRealms";
import { fontSizes, makeThemedStyles } from "../foundation/theme";
import { useRealmCreation } from "../realmManagement";
import { hasAttentionOf, useRealms } from "../realms";
import { BottomSheet } from "../ui/bottomSheet";
import { PhoneGroup, PhoneRow } from "./phoneList";
import { realmRowNoteOf, realmStateOf } from "./phoneRealmRowRules";

/**
 * The Realm on show at the head of the Outposts tab: its Crest, name and host, and whether another Realm needs the
 * owner. Pressing it opens the sheet that switches Realm or adds one.
 */
export function PhoneRealmRow() {
  const local = useLocalStyles();
  const { activeRealm, hostFailures, isUnreachable, needsOwner, realms, switchRealm } = useRealms();
  const { open: openRealmCreation } = useRealmCreation();
  const [isSwitching, setSwitching] = useState(false);
  const activeKey = crestKeyOf(activeRealm);
  const isAsked = realms.some((card) => crestKeyOf(card) !== activeKey && hasAttentionOf(needsOwner, card));
  const note = realmRowNoteOf({ hostName: activeRealm.hostName, isAsked, isUnreachable });
  const entries = crestPillRealmsOf(realms, { hostFailures, needsOwner });
  return (
    <>
      <Pressable
        accessibilityLabel={`${activeRealm.name}, ${note}. Switch Realm`}
        accessibilityRole="button"
        onPress={() => setSwitching(true)}
        style={({ pressed }) => [local.row, pressed && local.pressed]}
      >
        <View>
          <CrestArtView isDimmed={isUnreachable} name={activeRealm.name} number={activeRealm.crest.number} size={28} />
          {isAsked && <AttentionMark place="small" />}
        </View>
        <View style={local.text}>
          <Text numberOfLines={1} style={local.name}>
            {activeRealm.name}
          </Text>
          <Text numberOfLines={2} style={[local.note, isUnreachable && local.unreachable]}>
            {note}
          </Text>
        </View>
        <Text style={local.link}>Switch Realm</Text>
      </Pressable>
      {isSwitching && (
        <BottomSheet onClose={() => setSwitching(false)} title="Realms">
          <PhoneGroup>
            {entries.map((entry) => {
              const state = realmStateOf(entry, activeKey);
              return (
                <PhoneRow
                  accessibilityLabel={[entry.name, ...state].join(", ")}
                  key={entry.key}
                  lead={
                    <View>
                      <CrestArtView
                        isDimmed={!entry.isReachable}
                        name={entry.name}
                        number={entry.crest.number}
                        size={24}
                      />
                      {entry.hasAttention === true && <AttentionMark place="small" />}
                    </View>
                  }
                  note={state.length === 0 ? undefined : state.join(" · ")}
                  onPress={() => {
                    setSwitching(false);
                    const card = realms.find((each) => crestKeyOf(each) === entry.key);
                    if (card !== undefined && entry.key !== activeKey) switchRealm(card);
                  }}
                  title={entry.name}
                />
              );
            })}
          </PhoneGroup>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              setSwitching(false);
              openRealmCreation();
            }}
            style={({ pressed }) => [local.add, pressed && local.pressed]}
          >
            <Text style={local.addText}>Add a Realm</Text>
          </Pressable>
        </BottomSheet>
      )}
    </>
  );
}

const useLocalStyles = makeThemedStyles((colors, { fonts, radii }) => ({
  add: {
    alignItems: "center",
    borderColor: colors.borderStrong,
    borderRadius: radii.xl,
    borderWidth: 1,
    justifyContent: "center",
    minHeight: 44,
  },
  addText: { color: colors.text, fontFamily: fonts.sans, fontSize: fontSizes.base, fontWeight: "600" },
  link: { color: colors.accentText, fontFamily: fonts.sans, fontSize: fontSizes.md, fontWeight: "600" },
  name: { color: colors.text, fontFamily: fonts.sans, fontSize: fontSizes.base, fontWeight: "700" },
  note: { color: colors.textMuted, fontFamily: fonts.sans, fontSize: fontSizes.sm },
  pressed: { backgroundColor: colors.controlHover },
  row: {
    alignItems: "center",
    backgroundColor: colors.control,
    borderColor: colors.border,
    borderRadius: radii.xl,
    borderWidth: 1,
    flexDirection: "row",
    gap: 10,
    minHeight: 56,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  text: { flex: 1, minWidth: 0 },
  unreachable: { color: colors.dangerText },
}));
