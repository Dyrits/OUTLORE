import { Text, View } from "react-native";
import type { LoreField } from "./loreRows";
import { useLoreStyles } from "./loreStyles";

/** The details of an opened lore entry, each on its own line: the label in a column, the value beside it. */
export function LoreFields({ fields }: { fields: ReadonlyArray<LoreField> }) {
  const local = useLoreStyles();
  return (
    <View style={local.fields}>
      {fields.map(({ label, value }) => (
        <View key={label} style={local.field}>
          <Text style={local.fieldLabel}>{label}</Text>
          <Text selectable style={local.fieldValue}>
            {value}
          </Text>
        </View>
      ))}
    </View>
  );
}
