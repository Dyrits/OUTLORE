import type { ElementRef } from "react";
import { Pressable, Text, View } from "react-native";
import { CrestArtView } from "../../crest";
import { stateLabels } from "../../foundation/theme";
import { StateBadge } from "../../ui/stateMarks";
import type { QuickOpenEntry } from "./quickOpenEntries";
import { quickOpenShortcutLabelOf, type ShortcutPlatform } from "./quickOpenShortcuts";
import { useQuickOpenStyles } from "./quickOpenStyles";

/** Props for one row of the Quick open list. */
export type QuickOpenRowProps = {
  readonly entry: QuickOpenEntry;
  readonly isActive: boolean;
  readonly platform: ShortcutPlatform;
  readonly onPress: () => void;
  /** Reports the row gaining or keeping the keyboard focus, so it becomes the row Enter opens. */
  readonly onFocus: () => void;
  readonly onHoverIn: () => void;
  /** Receives the highlighted row's instance, so the list can focus and scroll it into view. */
  readonly onActiveInstance: (instance: ElementRef<typeof View> | null) => void;
};

/** One Quick open row: its title and place, and beside it the Realm's Crest, the state, or the action's shortcut. */
export function QuickOpenRow({
  entry,
  isActive,
  onActiveInstance,
  onFocus,
  onHoverIn,
  onPress,
  platform,
}: QuickOpenRowProps) {
  const local = useQuickOpenStyles();
  const shortcut = entry._tag === "Action" ? quickOpenShortcutLabelOf(entry.actionId, platform) : null;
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
      onFocus={onFocus}
      onHoverIn={onHoverIn}
      onPress={onPress}
      ref={isActive ? onActiveInstance : undefined}
      style={({ pressed }) => [local.row, isActive && local.rowActive, pressed && local.rowPressed]}
    >
      <View style={local.rowText}>
        <Text numberOfLines={1} style={[local.rowTitle, isActive && local.rowTitleActive]}>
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
      {entry.state !== undefined && <StateBadge state={entry.state} />}
      {shortcut !== null && <Text style={local.shortcut}>{shortcut}</Text>}
    </Pressable>
  );
}
