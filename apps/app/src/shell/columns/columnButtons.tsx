import { StyleSheet, View } from "react-native";
import { ClosePaneButton, ExpandPaneButton, FoldPaneButton, ShrinkPaneButton } from "../../ui/questHeaderButtons";
import { expandIdOf, shrinkIdOf } from "./columnFocus";
import type { ColumnKind } from "./columnPlan";

/** A column's own buttons: Shrink in place of Expand and Fold while it has all the room, then Close, whatever it shows. */
export function ColumnButtons({
  column,
  onClose,
  onExpand,
  onFold,
  onShrink,
}: {
  column: ColumnKind;
  onClose: () => void;
  onExpand?: (() => void) | undefined;
  onFold?: (() => void) | undefined;
  onShrink?: (() => void) | undefined;
}) {
  return (
    <View style={local.buttons}>
      {onShrink !== undefined ? (
        <ShrinkPaneButton label={`Shrink the ${column}`} nativeID={shrinkIdOf(column)} onPress={onShrink} />
      ) : (
        <>
          {onExpand !== undefined && (
            <ExpandPaneButton label={`Expand the ${column}`} nativeID={expandIdOf(column)} onPress={onExpand} />
          )}
          {onFold !== undefined && <FoldPaneButton label={`Fold the ${column}`} onPress={onFold} />}
        </>
      )}
      <ClosePaneButton label={`Close the ${column} panel`} onPress={onClose} />
    </View>
  );
}

const local = StyleSheet.create({ buttons: { alignItems: "center", flexDirection: "row", gap: 4 } });
