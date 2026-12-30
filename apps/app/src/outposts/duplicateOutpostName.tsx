import { Text, View } from "react-native";
import { useStyles } from "../foundation/styles";
import { Button } from "../ui/button";
import { OutpostDialog } from "../ui/outpostDialog";

/** Asks before an Outpost takes the name of another active one. */
export function DuplicateOutpostName({
  isBusy,
  name,
  onCancel,
  onUse,
}: {
  isBusy: boolean;
  name: string;
  onCancel: () => void;
  onUse: () => void;
}) {
  const styles = useStyles();
  return (
    <OutpostDialog isBusy={isBusy} onCancel={onCancel} title="Use the same outpost name?">
      <Text style={styles.body}>Another active outpost is named "{name}". Use this name too?</Text>
      <View style={styles.inlineRow}>
        <Button isDisabled={isBusy} label="Cancel" onPress={onCancel} />
        <Button isDisabled={isBusy} label="Use this name" onPress={onUse} />
      </View>
    </OutpostDialog>
  );
}
