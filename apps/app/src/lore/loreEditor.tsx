import { TextInput, View } from "react-native";
import { useStyles } from "../foundation/styles";
import { Button } from "../ui/button";
import { useLoreStyles } from "./loreStyles";

/** The field an entry's text is rewritten in, with Save and Cancel: beside them under a row, above them in the panel. */
export function LoreEditor({
  isPending,
  isStacked = false,
  onCancel,
  onSave,
  onType,
  text,
}: {
  isPending: boolean;
  isStacked?: boolean;
  onCancel: () => void;
  onSave: () => void;
  onType: (text: string) => void;
  text: string;
}) {
  const styles = useStyles();
  const local = useLoreStyles();
  return (
    <View style={local.editor}>
      <TextInput
        accessibilityLabel="Lore text"
        editable={!isPending}
        multiline
        onChangeText={onType}
        style={[styles.input, local.editorField, isStacked && local.editorTall]}
        value={text}
      />
      <Button label="Save" onPress={onSave} />
      <Button isPrimary={false} label="Cancel" onPress={onCancel} />
    </View>
  );
}
