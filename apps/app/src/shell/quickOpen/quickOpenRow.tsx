import type { ElementRef } from "react";
import { Pressable, Text, View } from "react-native";
import { CrestArtView } from "../../crest";
import { stateLabels, useTheme } from "../../foundation/theme";
import { SettingsIcon } from "../../ui/settingsIcons";
import { StateMark } from "../../ui/stateMarks";
import type { QuickOpenEntry } from "./quickOpenEntries";
import { quickOpenMarkOf } from "./quickOpenRowRules";
import { quickOpenShortcutLabelOf, type ShortcutPlatform } from "./quickOpenShortcuts";
import { useQuickOpenStyles } from "./quickOpenStyles";

/** Props for one row of the Quick open list. */
export type QuickOpenRowProps = {
  readonly entry: QuickOpenEntry;
  readonly isActive: boolean;
  /** Whether the list is drawn with the keys it answers to; the phone's sheet has no keyboard to name. */
  readonly isKeyed: boolean;
  readonly platform: ShortcutPlatform;
  readonly onPress: () => void;
  /** Reports the row gaining or keeping the keyboard focus, so it becomes the row Enter opens. */
  readonly onFocus: () => void;
  readonly onHoverIn: () => void;
  /** Receives the highlighted row's instance, so the list can focus and scroll it into view. */
  readonly onActiveInstance: (instance: ElementRef<typeof View> | null) => void;
};

/** The row's mark, drawn. */
function QuickOpenMarkView({ entry }: { entry: QuickOpenEntry }) {
  const { colors } = useTheme();
  const mark = quickOpenMarkOf(entry);
  if ("state" in mark) return <StateMark state={mark.state} />;
  return <SettingsIcon name={mark.icon} size={15} tint={colors.textSecondary} />;
}

/**
 * One Quick open row: its mark, its title and place on one line, and beside them another Realm's Crest or name, the
 * action's shortcut, or the key that opens the highlighted row.
 */
export function QuickOpenRow({
  entry,
  isActive,
  isKeyed,
  onActiveInstance,
  onFocus,
  onHoverIn,
  onPress,
  platform,
}: QuickOpenRowProps) {
  const local = useQuickOpenStyles();
  const shortcut = isKeyed && entry._tag === "Action" ? quickOpenShortcutLabelOf(entry.actionId, platform) : null;
  const label = [
    entry.title,
    ...(entry.subtitle !== null ? [entry.subtitle] : []),
    ...(entry.realmName !== undefined ? [entry.realmName] : []),
    ...(entry.state !== undefined ? [stateLabels[entry.state]] : []),
    ...(shortcut !== null ? [shortcut] : []),
  ].join(", ");
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      accessibilityState={{ selected: isActive }}
      aria-current={isActive}
      onFocus={onFocus}
      onHoverIn={onHoverIn}
      onPress={onPress}
      ref={isActive ? onActiveInstance : undefined}
      style={({ pressed }) => [
        local.row,
        !isKeyed && local.rowTouch,
        isActive && local.rowActive,
        pressed && local.rowPressed,
      ]}
    >
      <View style={local.markSlot}>
        <QuickOpenMarkView entry={entry} />
      </View>
      <View style={local.rowText}>
        <Text numberOfLines={1} style={local.rowTitle}>
          {entry.title}
        </Text>
        {entry.subtitle !== null && (
          <Text numberOfLines={1} style={local.rowSubtitle}>
            {entry.subtitle}
          </Text>
        )}
      </View>
      {entry._tag === "Quest" && entry.crest !== undefined && (
        <CrestArtView name={entry.realmName ?? ""} number={entry.crest.number} size={18} />
      )}
      {entry._tag !== "Action" &&
        entry.realmName !== undefined &&
        (entry._tag !== "Quest" || entry.crest === undefined) && (
          <View style={local.realmTag}>
            <Text numberOfLines={1} style={local.realmTagText}>
              {entry.realmName}
            </Text>
          </View>
        )}
      {shortcut !== null && <Text style={local.shortcut}>{shortcut}</Text>}
      {isKeyed && isActive && entry._tag !== "Action" && <Text style={local.shortcut}>↵</Text>}
    </Pressable>
  );
}
