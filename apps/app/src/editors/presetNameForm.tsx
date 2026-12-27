import { useRef, useState } from "react";
import { Text, TextInput, View } from "react-native";
import { messageOf } from "../foundation/client";
import { useStyles } from "../foundation/styles";
import { useTheme } from "../foundation/theme";
import { Button } from "../ui/button";

/** Opens an inline name form and leaves it open with the host's error if saving fails. */
export function PresetNameForm({
  initialName = "",
  isDisabled = false,
  label,
  onSave,
}: {
  initialName?: string;
  isDisabled?: boolean;
  label: string;
  onSave: (name: string) => Promise<unknown>;
}) {
  const { colors } = useTheme();
  const styles = useStyles();
  const [isOpen, setIsOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [name, setName] = useState(initialName);
  const [error, setError] = useState<string | null>(null);
  const saving = useRef(false);
  const isBusy = isDisabled || isSaving;
  const close = () => {
    setIsOpen(false);
    setError(null);
    setName(initialName);
  };
  const save = async () => {
    if (isDisabled || saving.current || name.trim() === "") return;
    saving.current = true;
    setIsSaving(true);
    setError(null);
    try {
      await onSave(name.trim());
      close();
    } catch (reason) {
      setError(messageOf(reason));
    } finally {
      saving.current = false;
      setIsSaving(false);
    }
  };

  return isOpen ? (
    <View style={{ flexShrink: 1, gap: 8, maxWidth: "100%" }}>
      <Text style={styles.body}>Preset name</Text>
      <TextInput
        accessibilityLabel="Preset name"
        autoFocus
        editable={!isBusy}
        maxLength={80}
        onChangeText={setName}
        onSubmitEditing={save}
        placeholder="Preset name"
        placeholderTextColor={colors.textMuted}
        style={styles.input}
        value={name}
      />
      {error !== null && (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      )}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        <Button isDisabled={isBusy || name.trim() === ""} label="Save preset" onPress={save} />
        <Button isDisabled={isBusy} isPrimary={false} label="Cancel" onPress={close} />
      </View>
    </View>
  ) : (
    <Button isDisabled={isBusy} isPrimary={false} label={label} onPress={() => setIsOpen(true)} />
  );
}
