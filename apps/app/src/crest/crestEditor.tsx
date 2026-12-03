import type { RealmCrest } from "@outlore/contracts";
import { StyleSheet, Text, View } from "react-native";
import { emblemPaths } from "../foundation/emblems";
import { useStyles } from "../foundation/styles";
import { Button } from "../ui/button";
import { Choice } from "../ui/pickers";
import { crestHueSteps, shuffleCrest } from "./crestRules";
import { CrestView } from "./crestView";

const emblemOptions = Object.keys(emblemPaths);
const hueOptions = crestHueSteps.map(String);

const emblemLabelOf = (name: string) => `${name.slice(0, 1).toUpperCase()}${name.slice(1)}`;

/** Edits a Realm's Crest: its emblem and hue, or a shuffled pair, shown on the shield as chosen. */
export function CrestEditor({
  crest,
  isDisabled = false,
  onChange,
}: {
  crest: RealmCrest;
  isDisabled?: boolean;
  onChange: (crest: RealmCrest) => void;
}) {
  const styles = useStyles();
  // The emblem and hue choices have no disabled state of their own, so a disabled editor ignores what they report.
  const change = (next: RealmCrest) => {
    if (!isDisabled) onChange(next);
  };
  return (
    <View style={local.editor}>
      <View style={local.row}>
        <CrestView crest={crest} size={40} />
        <View style={local.fields}>
          <View style={local.field}>
            <Text style={styles.muted}>Emblem</Text>
            <Choice
              accessibilityLabel="Crest emblem"
              label={emblemLabelOf}
              onChange={(emblem) => change({ emblem, hue: crest.hue })}
              options={emblemOptions}
              value={crest.emblem}
            />
          </View>
          <View style={local.field}>
            <Text style={styles.muted}>Hue</Text>
            <Choice
              accessibilityLabel={`Crest hue, ${crest.hue}°`}
              label={(hue: string) => `${hue}°`}
              onChange={(hue) => change({ emblem: crest.emblem, hue: Number(hue) })}
              options={hueOptions}
              value={String(crest.hue)}
            />
          </View>
        </View>
      </View>
      <Button
        isDisabled={isDisabled}
        isPrimary={false}
        label="Shuffle the Crest"
        onPress={() => change(shuffleCrest())}
      />
    </View>
  );
}

const local = StyleSheet.create({
  editor: { gap: 10 },
  field: { alignItems: "center", flexDirection: "row", gap: 12, justifyContent: "space-between" },
  fields: { flex: 1, gap: 10 },
  row: { alignItems: "center", flexDirection: "row", gap: 18 },
});
