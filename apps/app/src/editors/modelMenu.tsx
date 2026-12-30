import { useRef, useState } from "react";
import { Pressable, ScrollView, type StyleProp, Text, TextInput, View, type ViewStyle } from "react-native";
import type { CompanionPickerProps } from "../foundation/companionPickerProps";
import { effortName, runnerSummaryOf } from "../foundation/formatting";
import { countedOf } from "../foundation/labels";
import { useStyles } from "../foundation/styles";
import { fontSizes, makeThemedStyles, useTheme } from "../foundation/theme";
import { EffortBar } from "../ui/effortBar";
import { handCursor, isHovered } from "../ui/pointer";
import { ProviderMark } from "../ui/providerMarks";
import { SettingsIcon } from "../ui/settingsIcons";
import { useMenuKeys } from "../ui/useMenuKeys";
import { tabsOf } from "./accountModels";
import { groupNameOf, isSearchOffered, isSoleModelOf, modelGroupsOf, noModelTextOf } from "./modelMenuRules";
import { entriesOf } from "./presetEntries";
import { companionOf } from "./runnerChoices";

/**
 * A composer's model menu, open at its button: the saved companions, then every model that can run, the effort, and the
 * way to configure the companions. A companion puts its whole order of use in place; a model becomes the only one.
 */
export function ModelMenu({
  onClose,
  onConfigure,
  onOrderOfUse,
  style,
  ...picker
}: CompanionPickerProps & {
  readonly onClose: () => void;
  /** Opens the Companions page. */
  readonly onConfigure: () => void;
  /** Opens this conversation's Companions view, where its backups and their order are edited. */
  readonly onOrderOfUse: () => void;
  readonly style: StyleProp<ViewStyle>;
}) {
  const { accountId, effort, effortOptions, harness, harnesses, model, presetChoice } = picker;
  const styles = useStyles();
  const local = useLocalStyles();
  const { colors } = useTheme();
  const [query, setQuery] = useState("");
  const entryRef = useMenuKeys({ takesFocus: false });
  const current = { accountId, effort, harness, model };
  const backups = presetChoice?.backups ?? null;
  const stack = backups === null ? null : { ...current, backups };
  const companions = entriesOf(presetChoice?.presets ?? [], stack);
  const tabs = tabsOf(harnesses, picker.isAccountShown, current);
  const groups = modelGroupsOf(tabs, query);
  // Down from the search goes to the first row, from where the arrows carry on.
  const firstRow = useRef<{ readonly focus: () => void } | null>(null);
  let place = 0;
  const entryAt = (index: number) => {
    const ref = entryRef(index);
    if (index > 0) return ref;
    return (entry: Parameters<typeof ref>[0]) => {
      firstRow.current = entry;
      ref(entry);
    };
  };
  const rowOf = (
    key: string,
    isChosen: boolean,
    onPress: () => void,
    title: string,
    line: string | null,
    label: string,
  ) => (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="menuitem"
      aria-current={isChosen}
      key={key}
      onPress={() => {
        onClose();
        onPress();
      }}
      ref={entryAt(place++)}
      style={(state) => [local.row, handCursor, (state.pressed || isHovered(state)) && local.rowHovered]}
    >
      <View style={local.words}>
        <Text numberOfLines={1} style={local.title}>
          {title}
        </Text>
        {line !== null && (
          <Text numberOfLines={1} style={local.line}>
            {line}
          </Text>
        )}
      </View>
      {isChosen && <Text style={styles.menuTick}>✓</Text>}
    </Pressable>
  );
  return (
    <View accessibilityLabel="Companion (model)" accessibilityRole="menu" style={[style, local.menu]}>
      {isSearchOffered(tabs) && (
        <TextInput
          accessibilityLabel="Search models"
          onChangeText={setQuery}
          onKeyPress={(event) => {
            if (event.nativeEvent.key !== "ArrowDown") return;
            event.preventDefault();
            firstRow.current?.focus();
          }}
          placeholder="Search models…"
          placeholderTextColor={colors.placeholder}
          style={local.search}
          value={query}
        />
      )}
      <ScrollView style={local.list}>
        {query.trim() === "" && companions.length > 0 && (
          <>
            <Text style={local.heading}>Companions</Text>
            {companions.map(({ isChosen, preset }) => {
              const summary = `${runnerSummaryOf(harnesses, preset.runner)} · ${countedOf(preset.backups.length, "backup")}`;
              return rowOf(
                `companion:${preset.name}`,
                isChosen,
                () => presetChoice?.onPreset(preset),
                preset.name,
                summary,
                `Companion ${preset.name}, ${summary}`,
              );
            })}
          </>
        )}
        {groups.map((group) => {
          const name = groupNameOf(group);
          return (
            <View key={`${group.harness}:${group.accountId ?? ""}`}>
              <View style={local.groupHead}>
                <ProviderMark harness={group.harness} size={13} />
                <Text numberOfLines={1} style={local.heading}>
                  {name}
                </Text>
              </View>
              {group.models.map((option) =>
                rowOf(
                  `model:${group.harness}:${group.accountId ?? ""}:${option.id}`,
                  isSoleModelOf(current, backups, group, option.id),
                  () =>
                    presetChoice?.onPreset({
                      backups: [],
                      name: "",
                      runner: companionOf(harnesses, current, group.harness, group.accountId, option.id),
                    }),
                  option.label,
                  null,
                  `${option.label}, ${name}`,
                ),
              )}
            </View>
          );
        })}
        {groups.length === 0 && <Text style={local.none}>{noModelTextOf(query)}</Text>}
      </ScrollView>
      {effortOptions.length > 1 && (
        <View style={local.effort}>
          <Text style={local.line}>Effort · {effortName(effort)}</Text>
          <EffortBar
            accessibilityLabel="Effort"
            label={effortName}
            onChange={picker.onEffort}
            options={effortOptions}
            value={effort}
          />
        </View>
      )}
      <View style={local.foot}>
        {[
          { icon: "sliders" as const, label: "Order of use and backups", onPress: onOrderOfUse },
          { icon: "gear" as const, label: "Configure companions", onPress: onConfigure },
        ].map((action, index) => (
          <Pressable
            accessibilityLabel={action.label}
            accessibilityRole="menuitem"
            key={action.label}
            onPress={() => {
              onClose();
              action.onPress();
            }}
            ref={entryRef(place + index)}
            style={(state) => [local.action, handCursor, (state.pressed || isHovered(state)) && local.rowHovered]}
          >
            <SettingsIcon name={action.icon} size={15} tint={colors.textSecondary} />
            <Text style={local.title}>{action.label}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const useLocalStyles = makeThemedStyles((colors, { fonts, radii }) => ({
  action: {
    alignItems: "center",
    borderRadius: radii.md,
    flexDirection: "row",
    gap: 10,
    minHeight: 34,
    paddingHorizontal: 10,
  },
  effort: { borderTopColor: colors.border, borderTopWidth: 1, gap: 4, paddingHorizontal: 10, paddingVertical: 8 },
  foot: { borderTopColor: colors.border, borderTopWidth: 1 },
  groupHead: { alignItems: "center", flexDirection: "row", gap: 6, paddingHorizontal: 10 },
  heading: {
    color: colors.textMuted,
    fontFamily: fonts.sans,
    fontSize: fontSizes.sm,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  line: { color: colors.textMuted, fontFamily: fonts.sans, fontSize: fontSizes.sm },
  list: { flexShrink: 1 },
  menu: { overflow: "hidden", padding: 4 },
  none: { color: colors.textMuted, fontFamily: fonts.sans, fontSize: fontSizes.md, padding: 10 },
  row: {
    alignItems: "center",
    borderRadius: radii.md,
    flexDirection: "row",
    gap: 10,
    minHeight: 34,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  rowHovered: { backgroundColor: colors.controlHover },
  search: {
    color: colors.text,
    fontFamily: fonts.sans,
    fontSize: fontSizes.base,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  title: { color: colors.text, fontFamily: fonts.sans, fontSize: fontSizes.base },
  words: { flex: 1, minWidth: 0 },
}));
