import { useState } from "react";
import { Text, TextInput, View } from "react-native";
import type { ServiceClient } from "../foundation/client";
import { useStyles } from "../foundation/styles";
import { fontSizes, makeThemedStyles } from "../foundation/theme";
import { useOwnerAction } from "../foundation/useOwnerAction";
import { useServiceQuery } from "../foundation/useServiceQuery";
import { Button } from "../ui/button";
import { SettingsCard } from "./settingsParts";

/**
 * The name of the computer this Outlore runs on: its sign-ins and spending carry it, the host menu lists it, and paired
 * devices see it. It starts as the machine's name; a blank name returns to that. From a paired device it names the host.
 */
export function ComputerNameCard({ client, onRenamed }: { client: ServiceClient; onRenamed: () => void }) {
  const styles = useStyles();
  const local = useLocalStyles();
  const { data: current, error: readError } = useServiceQuery(client, { _tag: "ReadHostName" });
  const [name, setName] = useState<string | null>(null);
  const { error, run } = useOwnerAction();
  const shown = name ?? current ?? "";
  const rename = () =>
    run(() =>
      client.request({ _tag: "RenameHost", name: shown }).then(() => {
        setName(null);
        onRenamed();
      }),
    );
  return (
    <SettingsCard title="Computer name">
      <Text style={styles.muted}>
        Names this computer, the host that paired devices connect to, and, until you rename one in the list below, its
        own sign-ins and their spending.
      </Text>
      <View style={local.row}>
        <TextInput
          accessibilityLabel="Computer name"
          maxLength={60}
          onChangeText={setName}
          onSubmitEditing={rename}
          style={local.input}
          value={shown}
        />
        <Button
          isDisabled={current === null || shown.trim() === current}
          isPrimary={false}
          label="Rename"
          onPress={rename}
        />
      </View>
      {(error ?? readError) !== null && <Text style={styles.error}>{error ?? readError}</Text>}
    </SettingsCard>
  );
}

const useLocalStyles = makeThemedStyles((colors, { fonts, radii }) => ({
  input: {
    backgroundColor: colors.page,
    borderColor: colors.edge,
    borderRadius: radii.md,
    borderWidth: 1,
    color: colors.text,
    // The button drops below the field where a narrow window has no room for both.
    flexBasis: 160,
    flexGrow: 1,
    flexShrink: 1,
    fontFamily: fonts.sans,
    fontSize: fontSizes.md,
    minWidth: 0,
    padding: 8,
  },
  row: { alignItems: "center", flexDirection: "row", flexWrap: "wrap", gap: 10 },
}));
